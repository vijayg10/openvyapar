import { PutObjectCommand, HeadObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import { r2Config } from '../config/r2';
import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

const PRESIGNED_URL_EXPIRY = 600; // 10 minutes
const MAX_IMAGE_WIDTH = 1200;
const THUMBNAIL_WIDTH = 200;
const THUMBNAIL_HEIGHT = 200;

export interface PresignedUploadResult {
  upload_url: string;
  storage_key: string;
  expires_in: number;
}

export interface ConfirmUploadResult {
  id: string;
  storage_key: string;
  cdn_url: string;
  cdn_thumbnail_url: string;
}

/**
 * Generate a presigned PUT URL for direct client-side upload to R2/S3.
 */
export async function generatePresignedUploadUrl(
  tenantId: string,
  productId: string,
  fileName: string,
  contentType: string,
): Promise<PresignedUploadResult> {
  if (!r2Config.isConfigured) {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Cloud storage is not configured');
  }

  // Verify product exists
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // Sanitize filename: remove path separators, keep extension
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Date.now();
  const storageKey = `tenants/${tenantId}/products/${productId}/${timestamp}-${sanitized}`;

  const command = new PutObjectCommand({
    Bucket: r2Config.bucketName,
    Key: storageKey,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(r2Config.client, command, {
    expiresIn: PRESIGNED_URL_EXPIRY,
  });

  return {
    upload_url: uploadUrl,
    storage_key: storageKey,
    expires_in: PRESIGNED_URL_EXPIRY,
  };
}

/**
 * Confirm an upload: verify object exists in R2, process with Sharp
 * (resize + thumbnail), and save product_images record.
 */
export async function confirmUpload(
  tenantId: string,
  productId: string,
  storageKey: string,
): Promise<ConfirmUploadResult> {
  if (!r2Config.isConfigured) {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Cloud storage is not configured');
  }

  // Verify product exists
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // Verify object exists in R2
  try {
    await r2Config.client.send(
      new HeadObjectCommand({
        Bucket: r2Config.bucketName,
        Key: storageKey,
      }),
    );
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'Uploaded file not found in cloud storage');
  }

  // Download the original image for processing
  const getResponse = await r2Config.client.send(
    new GetObjectCommand({
      Bucket: r2Config.bucketName,
      Key: storageKey,
    }),
  );

  const bodyBytes = await getResponse.Body?.transformToByteArray();
  if (!bodyBytes) {
    throw new AppError(500, 'PROCESSING_ERROR', 'Failed to read uploaded image');
  }

  const imageBuffer = Buffer.from(bodyBytes);

  // Process: resize to max 1200px width (preserving aspect ratio)
  const resizedBuffer = await sharp(imageBuffer)
    .resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true })
    .toBuffer();

  // Create thumbnail: 200x200 cover crop
  const thumbnailBuffer = await sharp(imageBuffer)
    .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'cover' })
    .toBuffer();

  // Upload processed image (overwrite original)
  await r2Config.client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucketName,
      Key: storageKey,
      Body: resizedBuffer,
      ContentType: 'image/webp',
    }),
  );

  // Upload thumbnail with -thumb suffix
  const thumbKey = storageKey.replace(/(\.[^.]+)?$/, '-thumb.webp');
  await r2Config.client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucketName,
      Key: thumbKey,
      Body: thumbnailBuffer,
      ContentType: 'image/webp',
    }),
  );

  const cdnUrl = `${r2Config.publicUrl}/${storageKey}`;
  const cdnThumbnailUrl = `${r2Config.publicUrl}/${thumbKey}`;

  // Get current max sort_order
  const maxSort = await db
    .selectFrom('product_images')
    .select(db.fn.max('sort_order').as('max_sort'))
    .where('product_id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  const nextSort = (maxSort?.max_sort ?? -1) + 1;

  // Insert product_images record
  const image = await db
    .insertInto('product_images')
    .values({
      product_id: productId,
      tenant_id: tenantId,
      url: cdnUrl, // Use cdn_url as the primary url for cloud images
      thumbnail_url: cdnThumbnailUrl,
      storage_type: 'cloud',
      storage_key: storageKey,
      cdn_url: cdnUrl,
      cdn_thumbnail_url: cdnThumbnailUrl,
      sort_order: nextSort,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: image.id,
    storage_key: storageKey,
    cdn_url: cdnUrl,
    cdn_thumbnail_url: cdnThumbnailUrl,
  };
}

/**
 * Delete an image from R2/S3 cloud storage.
 */
export async function deleteImage(storageKey: string): Promise<void> {
  if (!r2Config.isConfigured) {
    return; // Silently skip if cloud storage is not configured
  }

  try {
    // Delete the main image
    await r2Config.client.send(
      new DeleteObjectCommand({
        Bucket: r2Config.bucketName,
        Key: storageKey,
      }),
    );

    // Delete the thumbnail
    const thumbKey = storageKey.replace(/(\.[^.]+)?$/, '-thumb.webp');
    await r2Config.client.send(
      new DeleteObjectCommand({
        Bucket: r2Config.bucketName,
        Key: thumbKey,
      }),
    );
  } catch {
    // Log but don't throw - deletion failures shouldn't break the flow
    console.error(`Failed to delete cloud image: ${storageKey}`);
  }
}
