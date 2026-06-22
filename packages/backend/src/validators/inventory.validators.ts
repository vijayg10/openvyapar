import { z } from 'zod';

export const adjustInventorySchema = z.object({
  variant_id: z.string().uuid('Variant ID must be a valid UUID').optional(),
  new_quantity: z.number().int().nonnegative('Quantity must be a non-negative integer'),
  reason: z.string().min(1, 'Reason is required'),
});

export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
