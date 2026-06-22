import { z } from 'zod';

export const catalogQuerySchema = z.object({
  branch_id: z.string().uuid().optional(),
});
export type CatalogQueryInput = z.infer<typeof catalogQuerySchema>;

const offlineTransactionItemSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive(),
  unit_price: z.number().nonnegative(),
});

const offlinePaymentSchema = z.object({
  method: z.enum(['cash', 'upi', 'card']),
  amount: z.number().positive(),
  reference: z.string().nullable().optional(),
  change_given: z.number().nonnegative().nullable().optional(),
});

const offlineTransactionSchema = z.object({
  temp_invoice_number: z.string().min(1),
  sale_date: z.string(),
  branch_id: z.string().uuid(),
  items: z.array(offlineTransactionItemSchema).min(1, 'At least one item is required'),
  payments: z.array(offlinePaymentSchema).min(1, 'At least one payment is required'),
  customer_id: z.string().uuid().nullable().optional(),
  discount_type: z.enum(['flat', 'percent', 'percentage']).nullable().optional(),
  discount_value: z.number().nonnegative().nullable().optional(),
  is_inter_state: z.boolean().optional().default(false),
});

export const syncTransactionsSchema = z.object({
  terminal_id: z.string().min(1),
  transactions: z.array(offlineTransactionSchema).min(1, 'At least one transaction is required'),
});
export type SyncTransactionsInput = z.infer<typeof syncTransactionsSchema>;
export type OfflineTransaction = z.infer<typeof offlineTransactionSchema>;

export const conflictResolutionSchema = z.object({
  resolution_status: z.enum(['resolved', 'dismissed']),
  notes: z.string().optional(),
});
export type ConflictResolutionInput = z.infer<typeof conflictResolutionSchema>;
