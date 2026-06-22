import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env';
import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import { r2Config } from '../config/r2';
import { generatePresignedUploadUrl, confirmUpload } from './cloud-storage.service';

const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];
const THUMBNAIL_WIDTH = 200;
const THUMBNAIL_HEIGHT = 200;

// Ensure upload directories exist
function ensureUploadDirs() {
  const uploadDir = path.resolve(env.UPLOAD_DIR);
  const thumbDir = path.join(uploadDir, 'thumbnails');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  if (!fs.existsSync(thumbDir)) {
    fs.mkdirSync(thumbDir, { recursive: true });
  }
  return { uploadDir, thumbDir };
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const { uploadDir } = ensureUploadDirs();
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError(400, 'INVALID_FILE', 'File type not supported (JPEG, PNG, WEBP only)'));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_FILE_SIZE,
  },
});

/**
 * Generate a thumbnail for an image file.
 * @returns The relative path to the thumbnail.
 */
export async function generateThumbnail(filePath: string): Promise<string> {
  const { thumbDir } = ensureUploadDirs();
  const filename = path.basename(filePath);
  const thumbnailFilename = `thumb-${filename}`;
  const thumbnailPath = path.join(thumbDir, thumbnailFilename);

  await sharp(filePath)
    .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'cover' })
    .toFile(thumbnailPath);

  return `/uploads/thumbnails/${thumbnailFilename}`;
}

/**
 * Check if a tenant is configured for cloud image storage.
 * Returns true only when the tenant setting is 'cloud' AND R2 is configured.
 */
export async function isCloudStorageEnabled(tenantId: string): Promise<boolean> {
  const tenant = await db
    .selectFrom('tenants')
    .select('settings')
    .where('id', '=', tenantId)
    .executeTakeFirst();

  if (!tenant) return false;

  const settings = (tenant.settings ?? {}) as Record<string, unknown>;
  return settings.image_storage_type === 'cloud' && !!r2Config.isConfigured;
}

/**
 * Process uploaded images for a product.
 * When tenant settings image_storage_type='cloud' and R2 is configured,
 * uses CloudStorageService. Falls back to local Multer storage otherwise.
 */
export async function processProductImages(
  tenantId: string,
  productId: string,
  files: Express.Multer.File[],
) {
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

  // Check if cloud storage should be used for this tenant
  const useCloud = await isCloudStorageEnabled(tenantId);

  if (useCloud) {
    // Cloud path: upload each file via CloudStorageService
    const results: Array<{
      id: string;
      url: string;
      thumbnail_url: string | null;
      is_primary: boolean;
      sort_order: number;
    }> = [];

    for (const file of files) {
      try {
        // Generate presigned URL and upload from server side
        const presigned = await generatePresignedUploadUrl(
          tenantId,
          productId,
          file.originalname,
          file.mimetype,
        );

        // Upload the file buffer directly to R2
        const { PutObjectCommand } = await import('@aws-sdk/client-s3');
        await r2Config.client.send(
          new PutObjectCommand({
            Bucket: r2Config.bucketName,
            Key: presigned.storage_key,
            Body: fs.readFileSync(file.path),
            ContentType: file.mimetype,
          }),
        );

        // Confirm upload (processes image + creates DB record)
        const confirmed = await confirmUpload(tenantId, productId, presigned.storage_key);

        // Get the created image record for sort_order
        const imgRecord = await db
          .selectFrom('product_images')
          .select(['sort_order'])
          .where('id', '=', confirmed.id)
          .executeTakeFirst();

        results.push({
          id: confirmed.id,
          url: confirmed.cdn_url,
          thumbnail_url: confirmed.cdn_thumbnail_url,
          is_primary: imgRecord?.sort_order === 0,
          sort_order: imgRecord?.sort_order ?? 0,
        });

        // Clean up local temp file
        fs.unlinkSync(file.path);
      } catch (err) {
        // Fallback to local storage if cloud upload fails
        console.error('Cloud upload failed, falling back to local storage:', err);
        const localResult = await processFileLocally(tenantId, productId, file);
        results.push(localResult);
      }
    }

    return results;
  }

  // Local storage path (default)
  const results: Array<{
    id: string;
    url: string;
    thumbnail_url: string | null;
    is_primary: boolean;
    sort_order: number;
  }> = [];

  for (const file of files) {
    const result = await processFileLocally(tenantId, productId, file);
    results.push(result);
  }

  return results;
}

/**
 * Process a single file using local storage (Multer path).
 */
async function processFileLocally(
  tenantId: string,
  productId: string,
  file: Express.Multer.File,
) {
  const url = `/uploads/${file.filename}`;
  const thumbnailUrl = await generateThumbnail(file.path);

  // Get current max sort_order
  const maxSort = await db
    .selectFrom('product_images')
    .select(db.fn.max('sort_order').as('max_sort'))
    .where('product_id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  const nextSort = (maxSort?.max_sort ?? -1) + 1;

  const image = await db
    .insertInto('product_images')
    .values({
      product_id: productId,
      tenant_id: tenantId,
      url,
      thumbnail_url: thumbnailUrl,
      storage_type: 'local',
      sort_order: nextSort,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: image.id,
    url: image.url,
    thumbnail_url: image.thumbnail_url,
    is_primary: image.sort_order === 0,
    sort_order: image.sort_order,
  };
}
