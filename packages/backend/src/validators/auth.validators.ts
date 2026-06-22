import { z } from 'zod';

export const loginSchema = z.object({
  phone: z.string().min(1, 'Phone is required'),
  password: z.string().min(1, 'Password is required'),
});

export const shiftOpenSchema = z.object({
  opening_cash: z.number().positive('Opening cash must be positive'),
});

export const shiftCloseSchema = z.object({
  closing_cash: z.number().nonnegative('Closing cash must be non-negative'),
});

export const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['owner', 'manager', 'cashier']),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  password: z.string().min(8).optional(),
  role: z.enum(['owner', 'manager', 'cashier']).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ShiftOpenInput = z.infer<typeof shiftOpenSchema>;
export type ShiftCloseInput = z.infer<typeof shiftCloseSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
