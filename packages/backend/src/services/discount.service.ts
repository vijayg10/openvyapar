import { AppError } from '../middleware/error-handler';

export function calculateDiscount(params: {
  subtotal: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
}): number {
  const { subtotal, discountType, discountValue } = params;

  if (discountType === 'flat') {
    return Math.min(discountValue, subtotal);
  }

  return Math.round(subtotal * discountValue / 100 * 100) / 100;
}

export function checkDiscountApproval(params: {
  discountPercent: number;
  maxDiscountPercent: number;
  approvedBy: string | null | undefined;
}): void {
  const { discountPercent, maxDiscountPercent, approvedBy } = params;

  if (discountPercent > maxDiscountPercent && !approvedBy) {
    throw new AppError(
      422,
      'DISCOUNT_APPROVAL_REQUIRED',
      'Discount exceeds threshold — manager approval required'
    );
  }
}
