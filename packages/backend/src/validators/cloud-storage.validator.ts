import { z } from 'zod';

const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export const uploadUrlSchema = z.object({
  product_id: z.string().uuid('Invalid product ID'),
  file_name: z.string().min(1, 'File name is required').max(255),
  content_type: z
    .string()
    .refine((val) => ALLOWED_CONTENT_TYPES.includes(val), {
      message: `Content type must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}`,
    }),
  file_size: z
    .number()
    .int()
    .positive('File size must be positive')
    .max(MAX_FILE_SIZE, `File size must not exceed ${MAX_FILE_SIZE / 1024 / 1024}MB`),
});
export type UploadUrlInput = z.infer<typeof uploadUrlSchema>;

export const confirmUploadSchema = z.object({
  product_id: z.string().uuid('Invalid product ID'),
  storage_key: z
    .string()
    .min(1, 'Storage key is required')
    .max(500)
    .regex(/^tenants\//, 'Invalid storage key format'),
});
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>;
