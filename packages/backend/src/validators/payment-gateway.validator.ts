import { z } from 'zod';

export const createOrderSchema = z.object({
  sale_id: z.string().uuid(),
  amount: z.number().positive(),
});

export const manualVerifySchema = z.object({
  reference_number: z.string().min(1, 'Reference number is required'),
  notes: z.string().optional(),
});

export const webhookPayloadSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string(),
        order_id: z.string(),
        status: z.string(),
        amount: z.number(),
      }),
    }),
  }),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ManualVerifyInput = z.infer<typeof manualVerifySchema>;
export type WebhookPayloadInput = z.infer<typeof webhookPayloadSchema>;
