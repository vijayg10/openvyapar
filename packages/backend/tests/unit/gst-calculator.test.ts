import { calculateGst, calculateLineItem } from '../../src/utils/gst-calculator';

describe('GST Calculator', () => {
  describe('calculateGst - Tax Exclusive', () => {
    it('should calculate 18% intra-state GST correctly', () => {
      const result = calculateGst({ amount: 1000, taxRate: 18, isInterState: false, isTaxInclusive: false });
      expect(result.taxableAmount).toBe(1000);
      expect(result.cgstRate).toBe(9);
      expect(result.sgstRate).toBe(9);
      expect(result.cgstAmount).toBe(90);
      expect(result.sgstAmount).toBe(90);
      expect(result.igstRate).toBe(0);
      expect(result.igstAmount).toBe(0);
      expect(result.totalTax).toBe(180);
      expect(result.totalWithTax).toBe(1180);
    });

    it('should calculate 18% inter-state GST (IGST) correctly', () => {
      const result = calculateGst({ amount: 1000, taxRate: 18, isInterState: true, isTaxInclusive: false });
      expect(result.igstRate).toBe(18);
      expect(result.igstAmount).toBe(180);
      expect(result.cgstAmount).toBe(0);
      expect(result.sgstAmount).toBe(0);
      expect(result.totalTax).toBe(180);
    });

    it('should handle 0% tax rate', () => {
      const result = calculateGst({ amount: 500, taxRate: 0, isInterState: false, isTaxInclusive: false });
      expect(result.totalTax).toBe(0);
      expect(result.totalWithTax).toBe(500);
    });

    it('should handle 5% GST slab', () => {
      const result = calculateGst({ amount: 200, taxRate: 5, isInterState: false, isTaxInclusive: false });
      expect(result.cgstRate).toBe(2.5);
      expect(result.sgstRate).toBe(2.5);
      expect(result.totalTax).toBe(10);
    });

    it('should handle 28% GST slab', () => {
      const result = calculateGst({ amount: 100, taxRate: 28, isInterState: false, isTaxInclusive: false });
      expect(result.totalTax).toBe(28);
      expect(result.cgstAmount).toBe(14);
      expect(result.sgstAmount).toBe(14);
    });
  });

  describe('calculateGst - Tax Inclusive', () => {
    it('should extract 18% from tax-inclusive price', () => {
      const result = calculateGst({ amount: 1180, taxRate: 18, isInterState: false, isTaxInclusive: true });
      expect(result.taxableAmount).toBe(1000);
      expect(result.totalTax).toBe(180);
      expect(result.totalWithTax).toBe(1180);
    });

    it('should extract 5% from tax-inclusive price', () => {
      const result = calculateGst({ amount: 105, taxRate: 5, isInterState: false, isTaxInclusive: true });
      expect(result.taxableAmount).toBe(100);
      expect(result.totalTax).toBe(5);
    });

    it('should handle 0% inclusive (no tax to extract)', () => {
      const result = calculateGst({ amount: 500, taxRate: 0, isInterState: false, isTaxInclusive: true });
      expect(result.taxableAmount).toBe(500);
      expect(result.totalTax).toBe(0);
    });
  });

  describe('calculateLineItem', () => {
    it('should calculate line total with discount and tax', () => {
      const result = calculateLineItem({
        unitPrice: 500,
        quantity: 2,
        discountAmount: 100,
        taxRate: 18,
        isInterState: false,
        isTaxInclusive: false,
      });
      // Gross: 1000, Net: 900, Tax: 162, Total: 1062
      expect(result.taxableAmount).toBe(900);
      expect(result.totalTax).toBe(162);
      expect(result.lineTotal).toBe(1062);
    });

    it('should handle zero discount', () => {
      const result = calculateLineItem({
        unitPrice: 100,
        quantity: 1,
        discountAmount: 0,
        taxRate: 12,
        isInterState: false,
        isTaxInclusive: false,
      });
      expect(result.taxableAmount).toBe(100);
      expect(result.totalTax).toBe(12);
      expect(result.lineTotal).toBe(112);
    });
  });
});
