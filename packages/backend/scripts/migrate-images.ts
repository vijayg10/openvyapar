/**
 * Image Migration Script: Local -> Cloud (R2/S3)
 *
 * Reads all local product images from the uploads/ directory,
 * uploads them to R2, and updates the product_images rows with cdn_url.
 *
 * Idempotent: skips images that already have storage_type='cloud'.
 *
 * Usage:
 *   npx tsx packages/backend/scripts/migrate-images.ts
 */

import path from 'path';
import fs from 'fs';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import dotenv from 'dotenv';

// Load env before importing app modules
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { db } from '../src/config/database';
import { r2Config } from '../src/config/r2';

const MAX_IMAGE_WIDTH = 1200;
const THUMBNAIL_WIDTH = 200;
const THUMBNAIL_HEIGHT = 200;
const UPLOAD_DIR = path.resolve(__dirname, '..', process.env.UPLOAD_DIR || './uploads');

interface MigrationStats {
  total: number;
  skipped: number;
  migrated: number;
  failed: number;
  errors: Array<{ id: string; error: string }>;
}

async function migrateImages(): Promise<MigrationStats> {
  const stats: MigrationStats = {
    total: 0,
    skipped: 0,
    migrated: 0,
    failed: 0,
    errors: [],
  };

  if (!r2Config.isConfigured) {
    console.error('R2/S3 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY, and R2_SECRET_KEY.');
    process.exit(1);
  }

  // Fetch all local images
  const images = await db
    .selectFrom('product_images')
    .selectAll()
    .where('storage_type', '=', 'local')
    .execute();

  stats.total = images.length;
  console.log(`Found ${images.length} local images to migrate.`);

  for (const image of images) {
    try {
      // Skip if already migrated (idempotent check)
      if (image.cdn_url) {
        console.log(`  Skipping ${image.id} - already has cdn_url`);
        stats.skipped++;
        continue;
      }

      // Resolve local file path
      const localPath = image.url.startsWith('/uploads/')
        ? path.join(UPLOAD_DIR, image.url.replace('/uploads/', ''))
        : path.join(UPLOAD_DIR, image.url);

      if (!fs.existsSync(localPath)) {
        console.warn(`  WARNING: Local file not found for image ${image.id}: ${localPath}`);
        stats.failed++;
        stats.errors.push({ id: image.id, error: `File not found: ${localPath}` });
        continue;
      }

      const fileBuffer = fs.readFileSync(localPath);

      // Generate storage key
      const fileName = path.basename(localPath);
      const storageKey = `tenants/${image.tenant_id}/products/${image.product_id}/${fileName}`;
      const thumbKey = storageKey.replace(/(\.[^.]+)?$/, '-thumb.webp');

      // Process image: resize to max 1200px width
      const resizedBuffer = await sharp(fileBuffer)
        .resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true })
        .toBuffer();

      // Create thumbnail: 200x200 cover crop
      const thumbnailBuffer = await sharp(fileBuffer)
        .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, { fit: 'cover' })
        .toBuffer();

      // Upload resized image to R2
      await r2Config.client.send(
        new PutObjectCommand({
          Bucket: r2Config.bucketName,
          Key: storageKey,
          Body: resizedBuffer,
          ContentType: 'image/webp',
        }),
      );

      // Upload thumbnail to R2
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

      // Update product_images record
      await db
        .updateTable('product_images')
        .set({
          storage_type: 'cloud',
          storage_key: storageKey,
          cdn_url: cdnUrl,
          cdn_thumbnail_url: cdnThumbnailUrl,
        })
        .where('id', '=', image.id)
        .execute();

      console.log(`  Migrated ${image.id} -> ${storageKey}`);
      stats.migrated++;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error(`  FAILED ${image.id}: ${errorMsg}`);
      stats.failed++;
      stats.errors.push({ id: image.id, error: errorMsg });
    }
  }

  return stats;
}

async function main() {
  console.log('=== Image Migration: Local -> Cloud ===');
  console.log(`Upload directory: ${UPLOAD_DIR}`);
  console.log(`R2 bucket: ${r2Config.bucketName}`);
  console.log(`R2 public URL: ${r2Config.publicUrl}`);
  console.log('');

  const stats = await migrateImages();

  console.log('');
  console.log('=== Migration Complete ===');
  console.log(`  Total:    ${stats.total}`);
  console.log(`  Migrated: ${stats.migrated}`);
  console.log(`  Skipped:  ${stats.skipped}`);
  console.log(`  Failed:   ${stats.failed}`);

  if (stats.errors.length > 0) {
    console.log('');
    console.log('Errors:');
    for (const err of stats.errors) {
      console.log(`  ${err.id}: ${err.error}`);
    }
  }

  await db.destroy();
  process.exit(stats.failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
