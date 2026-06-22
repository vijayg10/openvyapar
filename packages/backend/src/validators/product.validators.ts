import { z } from 'zod';

const TAX_RATES = [0, 5, 12, 18, 28] as const;

const variantSchema = z.object({
  name: z.string().min(1, 'Variant name is required'),
  sku: z.string().min(1, 'Variant SKU is required'),
  barcode: z.string().optional(),
  selling_price: z.number().positive('Selling price must be positive'),
  cost_price: z.number().positive('Cost price must be positive'),
  initial_stock: z.number().int().nonnegative().optional(),
});

export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  sku: z.string().min(1, 'SKU is required'),
  barcode: z.string().optional(),
  hsn_code: z.string().min(1, 'HSN code is required'),
  selling_price: z.number().positive('Selling price must be positive'),
  cost_price: z.number().positive('Cost price must be positive'),
  tax_rate: z.number().refine((v) => (TAX_RATES as readonly number[]).includes(v), {
    message: 'Tax rate must be one of 0, 5, 12, 18, 28',
  }),
  category_id: z.string().uuid('Category ID must be a valid UUID').optional(),
  low_stock_threshold: z.number().int().nonnegative().default(10),
  tax_inclusive: z.boolean().optional(),
  description: z.string().optional(),
  variants: z.array(variantSchema).optional(),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  sku: z.string().min(1).optional(),
  barcode: z.string().nullable().optional(),
  hsn_code: z.string().min(1).optional(),
  selling_price: z.number().positive().optional(),
  cost_price: z.number().positive().optional(),
  tax_rate: z
    .number()
    .refine((v) => (TAX_RATES as readonly number[]).includes(v), {
      message: 'Tax rate must be one of 0, 5, 12, 18, 28',
    })
    .optional(),
  category_id: z.string().uuid().nullable().optional(),
  low_stock_threshold: z.number().int().nonnegative().optional(),
  tax_inclusive: z.boolean().optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

export const productSearchSchema = z.object({
  q: z.string().min(1, 'Query parameter q is required'),
  limit: z.coerce.number().int().positive().max(50).default(10),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductSearchInput = z.infer<typeof productSearchSchema>;
