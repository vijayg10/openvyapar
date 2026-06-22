import { z } from 'zod';

export const createStockTransferSchema = z.object({
  from_branch_id: z.string().uuid(),
  to_branch_id: z.string().uuid(),
  items: z.array(z.object({
    product_id: z.string().uuid(),
    variant_id: z.string().uuid().nullable().optional(),
    quantity: z.number().int().positive(),
  })).min(1),
  reason: z.string().optional(),
});
export type CreateStockTransferInput = z.infer<typeof createStockTransferSchema>;

export const listStockTransfersSchema = z.object({
  branch_id: z.string().uuid().optional(),
  from_date: z.string().optional(),
  to_date: z.string().optional(),
  product_id: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
export type ListStockTransfersInput = z.infer<typeof listStockTransfersSchema>;
