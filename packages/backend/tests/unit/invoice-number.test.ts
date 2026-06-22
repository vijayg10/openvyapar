import { getFinancialYear } from '../../src/utils/invoice-number';

// Only test the pure function; generateInvoiceNumber requires DB
jest.mock('../../src/config/database', () => ({ db: {} }));

describe('Invoice Number', () => {
  describe('getFinancialYear', () => {
    it('should return correct FY for April onwards', () => {
      expect(getFinancialYear(new Date('2026-04-15'))).toBe('2026-27');
      expect(getFinancialYear(new Date('2026-12-31'))).toBe('2026-27');
    });

    it('should return correct FY for Jan-March', () => {
      expect(getFinancialYear(new Date('2027-01-15'))).toBe('2026-27');
      expect(getFinancialYear(new Date('2027-03-31'))).toBe('2026-27');
    });

    it('should handle FY transition boundary (March -> April)', () => {
      expect(getFinancialYear(new Date('2026-03-31'))).toBe('2025-26');
      expect(getFinancialYear(new Date('2026-04-01'))).toBe('2026-27');
    });
  });
});
