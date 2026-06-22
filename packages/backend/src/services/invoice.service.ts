import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

export async function getInvoiceData(tenantId: string, saleId: string) {
  const invoice = await db
    .selectFrom('invoices')
    .selectAll()
    .where('sale_id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sale not found');

  const sale = await db.selectFrom('sales').selectAll().where('id', '=', saleId).executeTakeFirstOrThrow();
  const items = await db.selectFrom('sale_items').selectAll().where('sale_id', '=', saleId).execute();
  const payments = await db.selectFrom('payments').selectAll().where('sale_id', '=', saleId).execute();
  const tenant = await db.selectFrom('tenants').selectAll().where('id', '=', tenantId).executeTakeFirstOrThrow();

  const customer = sale.customer_id
    ? await db.selectFrom('customers').selectAll().where('id', '=', sale.customer_id).executeTakeFirst()
    : null;

  const cashier = await db.selectFrom('tenant_users').select(['name']).where('id', '=', sale.cashier_id).executeTakeFirst();

  // Build HSN-wise tax summary
  const hsnMap = new Map<string, { taxableAmount: number; cgst: number; sgst: number; igst: number; quantity: number }>();
  for (const item of items) {
    const hsn = item.hsn_sac_code ?? 'UNCLASSIFIED';
    const existing = hsnMap.get(hsn) ?? { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, quantity: 0 };
    const taxable = Number(item.unit_price) * item.quantity - Number(item.discount_amount);
    existing.taxableAmount += taxable;
    existing.cgst += Number(item.cgst_amount ?? 0);
    existing.sgst += Number(item.sgst_amount ?? 0);
    existing.igst += Number(item.igst_amount ?? 0);
    existing.quantity += item.quantity;
    hsnMap.set(hsn, existing);
  }

  return {
    invoice_number: invoice.invoice_number,
    date: sale.sale_date,
    seller: {
      name: tenant.business_name,
      address: tenant.address,
      gstin: tenant.gstin,
      state_code: tenant.state_code,
      phone: tenant.phone,
      email: tenant.email,
    },
    buyer: {
      name: customer?.name ?? null,
      address: customer?.address ?? null,
      gstin: customer?.gstin ?? null,
      phone: customer?.phone ?? null,
    },
    items: items.map((i) => ({
      description: i.product_name,
      hsn_code: i.hsn_sac_code,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      discount: Number(i.discount_amount),
      taxable_amount: Number(i.unit_price) * i.quantity - Number(i.discount_amount),
      cgst_rate: Number(i.cgst_rate ?? 0),
      cgst_amount: Number(i.cgst_amount ?? 0),
      sgst_rate: Number(i.sgst_rate ?? 0),
      sgst_amount: Number(i.sgst_amount ?? 0),
      igst_rate: Number(i.igst_rate ?? 0),
      igst_amount: Number(i.igst_amount ?? 0),
      line_total: Number(i.line_total),
    })),
    subtotal: Number(sale.subtotal),
    total_discount: Number(sale.discount_amount),
    taxable_total: Number(sale.subtotal) - Number(sale.discount_amount),
    tax_summary: Array.from(hsnMap.entries()).map(([hsn, data]) => ({
      hsn_code: hsn,
      taxable_amount: data.taxableAmount,
      cgst_rate: data.cgst > 0 ? (data.cgst / data.taxableAmount) * 100 : 0,
      cgst_amount: data.cgst,
      sgst_rate: data.sgst > 0 ? (data.sgst / data.taxableAmount) * 100 : 0,
      sgst_amount: data.sgst,
      igst_rate: data.igst > 0 ? (data.igst / data.taxableAmount) * 100 : 0,
      igst_amount: data.igst,
    })),
    total_tax: Number(sale.tax_amount),
    grand_total: Number(sale.total),
    amount_in_words: numberToWords(Number(sale.total)),
    payments: payments.map((p) => ({ method: p.method, amount: Number(p.amount) })),
    is_inter_state: sale.is_inter_state,
  };
}

export async function getThermalData(tenantId: string, saleId: string) {
  const invoice = await db
    .selectFrom('invoices')
    .selectAll()
    .where('sale_id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sale not found');

  const sale = await db.selectFrom('sales').selectAll().where('id', '=', saleId).executeTakeFirstOrThrow();
  const items = await db.selectFrom('sale_items').selectAll().where('sale_id', '=', saleId).execute();
  const payments = await db.selectFrom('payments').selectAll().where('sale_id', '=', saleId).execute();
  const tenant = await db.selectFrom('tenants').selectAll().where('id', '=', tenantId).executeTakeFirstOrThrow();
  const cashier = await db.selectFrom('tenant_users').select(['name']).where('id', '=', sale.cashier_id).executeTakeFirst();

  const settings = (tenant.settings ?? {}) as Record<string, unknown>;

  // Build tax lines
  const taxLines: Array<{ label: string; amount: number }> = [];
  const cgstTotal = items.reduce((s, i) => s + Number(i.cgst_amount ?? 0), 0);
  const sgstTotal = items.reduce((s, i) => s + Number(i.sgst_amount ?? 0), 0);
  const igstTotal = items.reduce((s, i) => s + Number(i.igst_amount ?? 0), 0);

  if (cgstTotal > 0) taxLines.push({ label: 'CGST', amount: cgstTotal });
  if (sgstTotal > 0) taxLines.push({ label: 'SGST', amount: sgstTotal });
  if (igstTotal > 0) taxLines.push({ label: 'IGST', amount: igstTotal });

  return {
    header: {
      business_name: tenant.business_name,
      address: tenant.address ?? '',
      phone: tenant.phone,
      gstin: tenant.gstin,
    },
    invoice_number: invoice.invoice_number,
    date: sale.sale_date,
    cashier_name: cashier?.name ?? '',
    items: items.map((i) => ({
      name: i.product_name,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      tax_amount: Number(i.cgst_amount ?? 0) + Number(i.sgst_amount ?? 0) + Number(i.igst_amount ?? 0),
      line_total: Number(i.line_total),
    })),
    subtotal: Number(sale.subtotal),
    discount: Number(sale.discount_amount),
    tax_total: Number(sale.tax_amount),
    grand_total: Number(sale.total),
    tax_lines: taxLines,
    payments: payments.map((p) => ({
      method: p.method,
      amount: Number(p.amount),
      change_given: Number(p.change_given),
    })),
    footer: (settings.footer_text as string) ?? null,
  };
}

function numberToWords(num: number): string {
  if (num === 0) return 'Zero Rupees Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  function convert(n: number): string {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convert(n % 100) : '');
    if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '');
    if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '');
    return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '');
  }

  let result = convert(rupees) + ' Rupees';
  if (paise > 0) result += ' and ' + convert(paise) + ' Paise';
  return result + ' Only';
}
