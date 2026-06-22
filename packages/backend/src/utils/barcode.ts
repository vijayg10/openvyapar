/**
 * EAN-13 barcode utilities.
 */

/**
 * Calculate the check digit for an EAN-13 barcode.
 * @param digits - The first 12 digits of the barcode as a string.
 * @returns The single check digit (0-9).
 */
export function calculateEAN13CheckDigit(digits: string): number {
  if (digits.length !== 12 || !/^\d{12}$/.test(digits)) {
    throw new Error('EAN-13 check digit calculation requires exactly 12 numeric digits');
  }

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(digits[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }

  const remainder = sum % 10;
  return remainder === 0 ? 0 : 10 - remainder;
}

/**
 * Generate a complete EAN-13 barcode from 12 digits.
 * @param digits - The first 12 digits of the barcode.
 * @returns The full 13-digit EAN-13 barcode string.
 */
export function generateEAN13(digits: string): string {
  const checkDigit = calculateEAN13CheckDigit(digits);
  return `${digits}${checkDigit}`;
}

/**
 * Validate a complete EAN-13 barcode (13 digits).
 * @param barcode - The full 13-digit barcode string.
 * @returns True if the barcode has a valid check digit.
 */
export function validateEAN13(barcode: string): boolean {
  if (barcode.length !== 13 || !/^\d{13}$/.test(barcode)) {
    return false;
  }

  const expectedCheckDigit = calculateEAN13CheckDigit(barcode.slice(0, 12));
  return Number(barcode[12]) === expectedCheckDigit;
}
