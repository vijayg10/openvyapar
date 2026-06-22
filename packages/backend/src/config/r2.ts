import { S3Client } from '@aws-sdk/client-s3';

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || '';
const R2_ACCESS_KEY = process.env.R2_ACCESS_KEY || '';
const R2_SECRET_KEY = process.env.R2_SECRET_KEY || '';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'openvyapar-images';
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || '';

const isConfigured = R2_ACCOUNT_ID && R2_ACCESS_KEY && R2_SECRET_KEY;

const endpoint = R2_ACCOUNT_ID
  ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  : 'http://localhost:9000';

const s3Client = isConfigured
  ? new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId: R2_ACCESS_KEY,
        secretAccessKey: R2_SECRET_KEY,
      },
    })
  : new S3Client({
      region: 'us-east-1',
      endpoint: 'http://localhost:9000',
      credentials: {
        accessKeyId: 'minioadmin',
        secretAccessKey: 'minioadmin',
      },
      forcePathStyle: true,
    });

export const r2Config = {
  client: s3Client,
  bucketName: R2_BUCKET_NAME,
  publicUrl: R2_PUBLIC_URL || 'http://localhost:9000/' + R2_BUCKET_NAME,
  isConfigured,
};
