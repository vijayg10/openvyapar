import { z } from 'zod';

const saleItemSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive(),
  unit_price: z.number().nonnegative(),
  discount_type: z.enum(['flat', 'percent']).nullable().optional(),
  discount_value: z.number().nonnegative().nullable().optional(),
});

const paymentSchema = z.object({
  method: z.enum(['cash', 'upi', 'card']),
  amount: z.number().positive(),
  reference: z.string().nullable().optional(),
  change_given: z.number().nonnegative().nullable().optional(),
});

export const createSaleSchema = z.object({
  items: z.array(saleItemSchema).min(1, 'At least one item is required'),
  customer_id: z.string().uuid().nullable().optional(),
  discount: z.object({
    type: z.enum(['flat', 'percent']),
    value: z.number().nonnegative(),
    approved_by: z.string().uuid().nullable().optional(),
  }).nullable().optional(),
  payments: z.array(paymentSchema).min(1, 'At least one payment is required'),
  is_inter_state: z.boolean().optional().default(false),
  notes: z.string().nullable().optional(),
});

export const holdSaleSchema = z.object({
  items: z.array(z.object({
    product_id: z.string().uuid(),
    variant_id: z.string().uuid().nullable().optional(),
    quantity: z.number().int().positive(),
    unit_price: z.number().nonnegative(),
  })).min(1),
  customer_id: z.string().uuid().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type HoldSaleInput = z.infer<typeof holdSaleSchema>;
