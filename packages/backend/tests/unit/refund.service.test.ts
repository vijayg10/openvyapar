import { calculateItemRefundAmount } from '../../src/services/refund.service';

jest.mock('../../src/config/database', () => ({
  db: {},
}));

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

describe('Refund Service', () => {
  describe('calculateItemRefundAmount', () => {
    it('should calculate full refund when returning all items', () => {
      // line_total = 500 for 5 items at 100 each (no discount)
      const result = calculateItemRefundAmount(100, 5, 500, 5);
      expect(result).toBe(500);
    });

    it('should calculate partial refund proportionally', () => {
      // line_total = 500 for 5 items, refunding 2
      const result = calculateItemRefundAmount(100, 5, 500, 2);
      expect(result).toBe(200);
    });

    it('should handle discounted line totals correctly', () => {
      // 5 items at 100 each but line_total is 450 (10% discount applied)
      // per-unit effective = 450 / 5 = 90
      // refunding 3 => 90 * 3 = 270
      const result = calculateItemRefundAmount(100, 5, 450, 3);
      expect(result).toBe(270);
    });

    it('should handle single item refund', () => {
      const result = calculateItemRefundAmount(250, 1, 250, 1);
      expect(result).toBe(250);
    });

    it('should return 0 for zero refund quantity', () => {
      const result = calculateItemRefundAmount(100, 5, 500, 0);
      expect(result).toBe(0);
    });

    it('should round to 2 decimal places', () => {
      // line_total = 100 for 3 items => per unit = 33.333...
      // refunding 1 => 33.33
      const result = calculateItemRefundAmount(35, 3, 100, 1);
      expect(result).toBe(33.33);
    });

    it('should handle tax-inclusive line totals', () => {
      // line_total includes tax: 5 items, line_total = 590 (includes 18% GST on 500)
      // per-unit = 590 / 5 = 118
      // refunding 2 => 236
      const result = calculateItemRefundAmount(100, 5, 590, 2);
      expect(result).toBe(236);
    });

    it('should handle large quantities', () => {
      // 1000 items at 10 each, line_total = 9000 (10% discount)
      // per-unit effective = 9000 / 1000 = 9
      // refunding 500 => 4500
      const result = calculateItemRefundAmount(10, 1000, 9000, 500);
      expect(result).toBe(4500);
    });
  });
});
