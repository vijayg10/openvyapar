import { z } from 'zod';

const refundItemSchema = z.object({
  sale_item_id: z.string().uuid(),
  quantity: z.number().int().positive(),
});

export const createRefundSchema = z.object({
  items: z.array(refundItemSchema).min(1, 'At least one item is required'),
  refund_method: z.enum(['cash', 'credit_note', 'original_method']),
  reason: z.string().min(1, 'Reason is required'),
  approved_by: z.string().uuid().nullable().optional(),
});

export type CreateRefundInput = z.infer<typeof createRefundSchema>;
