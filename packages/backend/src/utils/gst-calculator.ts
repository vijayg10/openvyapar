export interface GstBreakdown {
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalTax: number;
  totalWithTax: number;
}

export function calculateGst(params: {
  amount: number;
  taxRate: number;
  isInterState: boolean;
  isTaxInclusive: boolean;
}): GstBreakdown {
  const { amount, taxRate, isInterState, isTaxInclusive } = params;

  let taxableAmount: number;
  let totalTax: number;

  if (isTaxInclusive) {
    taxableAmount = round2(amount / (1 + taxRate / 100));
    totalTax = round2(amount - taxableAmount);
  } else {
    taxableAmount = round2(amount);
    totalTax = round2(taxableAmount * taxRate / 100);
  }

  let cgstRate = 0, sgstRate = 0, igstRate = 0;
  let cgstAmount = 0, sgstAmount = 0, igstAmount = 0;

  if (isInterState) {
    igstRate = taxRate;
    igstAmount = totalTax;
  } else {
    cgstRate = taxRate / 2;
    sgstRate = taxRate / 2;
    cgstAmount = round2(totalTax / 2);
    sgstAmount = round2(totalTax - cgstAmount);
  }

  return {
    taxableAmount,
    cgstRate,
    cgstAmount,
    sgstRate,
    sgstAmount,
    igstRate,
    igstAmount,
    totalTax,
    totalWithTax: round2(taxableAmount + totalTax),
  };
}

export function calculateLineItem(params: {
  unitPrice: number;
  quantity: number;
  discountAmount: number;
  taxRate: number;
  isInterState: boolean;
  isTaxInclusive: boolean;
}): GstBreakdown & { lineTotal: number } {
  const { unitPrice, quantity, discountAmount, taxRate, isInterState, isTaxInclusive } = params;

  const grossAmount = round2(unitPrice * quantity);
  const netAmount = round2(grossAmount - discountAmount);

  const gst = calculateGst({
    amount: netAmount,
    taxRate,
    isInterState,
    isTaxInclusive,
  });

  return {
    ...gst,
    lineTotal: isTaxInclusive ? netAmount : round2(netAmount + gst.totalTax),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
