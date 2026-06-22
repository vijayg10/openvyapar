import { z } from 'zod';

export const createBranchSchema = z.object({
  code: z.string().min(1).max(20).regex(/^[A-Z0-9]+$/, 'Code must be uppercase alphanumeric'),
  name: z.string().min(1).max(255),
  address: z.string().optional(),
  phone: z.string().max(15).optional(),
  email: z.string().email().optional(),
  state_code: z.string().length(2).optional(),
});
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const updateBranchSchema = createBranchSchema.partial();
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;

export const assignManagerSchema = z.object({
  manager_id: z.string().uuid(),
});
export type AssignManagerInput = z.infer<typeof assignManagerSchema>;
