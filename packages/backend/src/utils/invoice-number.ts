import { db } from '../config/database';

export function getFinancialYear(date: Date = new Date()): string {
  const month = date.getMonth();
  const year = date.getFullYear();
  if (month >= 3) {
    return `${year}-${String(year + 1).slice(2)}`;
  }
  return `${year - 1}-${String(year).slice(2)}`;
}

export async function generateInvoiceNumber(
  tenantId: string,
  prefix: string,
  branchId?: string,
  branchCode?: string
): Promise<{ invoiceNumber: string; financialYear: string; sequenceNumber: number }> {
  const financialYear = getFinancialYear();

  // Sequence is scoped per (tenant_id, branch_id, financial_year)
  let query = db
    .selectFrom('invoices')
    .select(db.fn.max('sequence_number').as('max_seq'))
    .where('tenant_id', '=', tenantId)
    .where('financial_year', '=', financialYear);

  if (branchId) {
    query = query.where('branch_id', '=', branchId) as any;
  }

  const result = await query.executeTakeFirst();

  const sequenceNumber = (Number(result?.max_seq) || 0) + 1;
  const paddedSeq = String(sequenceNumber).padStart(4, '0');

  // Format: {branchCode}/{FY}/{sequence} when branch is provided, else {prefix}/{FY}/{sequence}
  const invoicePrefix = branchCode ?? prefix;
  const invoiceNumber = `${invoicePrefix}/${financialYear}/${paddedSeq}`;

  return { invoiceNumber, financialYear, sequenceNumber };
}
