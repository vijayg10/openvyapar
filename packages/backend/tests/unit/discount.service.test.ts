import { calculateDiscount, checkDiscountApproval } from '../../src/services/discount.service';

jest.mock('../../src/middleware/error-handler', () => ({
  AppError: class AppError extends Error {
    statusCode: number;
    code: string;
    constructor(statusCode: number, code: string, message: string) {
      super(message);
      this.statusCode = statusCode;
      this.code = code;
    }
  },
}));

describe('Discount Service', () => {
  describe('calculateDiscount', () => {
    it('should calculate flat discount', () => {
      expect(calculateDiscount({ subtotal: 1000, discountType: 'flat', discountValue: 200 })).toBe(200);
    });

    it('should cap flat discount at subtotal', () => {
      expect(calculateDiscount({ subtotal: 100, discountType: 'flat', discountValue: 200 })).toBe(100);
    });

    it('should calculate percentage discount', () => {
      expect(calculateDiscount({ subtotal: 1000, discountType: 'percent', discountValue: 10 })).toBe(100);
    });

    it('should handle 0% discount', () => {
      expect(calculateDiscount({ subtotal: 1000, discountType: 'percent', discountValue: 0 })).toBe(0);
    });
  });

  describe('checkDiscountApproval', () => {
    it('should not throw when discount is within threshold', () => {
      expect(() => checkDiscountApproval({
        discountPercent: 10,
        maxDiscountPercent: 20,
        approvedBy: null,
      })).not.toThrow();
    });

    it('should throw when discount exceeds threshold without approval', () => {
      expect(() => checkDiscountApproval({
        discountPercent: 25,
        maxDiscountPercent: 20,
        approvedBy: null,
      })).toThrow('Discount exceeds threshold');
    });

    it('should not throw when discount exceeds threshold with approval', () => {
      expect(() => checkDiscountApproval({
        discountPercent: 25,
        maxDiscountPercent: 20,
        approvedBy: 'manager-uuid',
      })).not.toThrow();
    });
  });
});
