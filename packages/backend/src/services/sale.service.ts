import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import { calculateLineItem } from '../utils/gst-calculator';
import { generateInvoiceNumber } from '../utils/invoice-number';
import { calculateDiscount, checkDiscountApproval } from './discount.service';
import type { CreateSaleInput } from '../validators/sale.validators';

export async function createSale(
  tenantId: string,
  cashierId: string,
  shiftId: string,
  branchId: string,
  input: CreateSaleInput,
  tenantSettings: Record<string, unknown>,
  branchCode?: string
) {
  return db.transaction().execute(async (trx) => {
    const maxDiscountPercent = (tenantSettings.max_discount_percent as number) ?? 100;
    const isTaxInclusive = (tenantSettings.tax_inclusive_pricing as boolean) ?? false;
    const invoicePrefix = (tenantSettings.invoice_prefix as string) ?? 'INV';

    // Build sale items with tax calculations
    let subtotal = 0;
    let totalTax = 0;
    const saleItems: Array<Record<string, unknown>> = [];

    for (const item of input.items) {
      const product = await trx
        .selectFrom('products')
        .selectAll()
        .where('id', '=', item.product_id)
        .where('tenant_id', '=', tenantId)
        .executeTakeFirst();

      if (!product) {
        throw new AppError(404, 'NOT_FOUND', `Product not found: ${item.product_id}`);
      }

      // Check stock
      const inventory = await trx
        .selectFrom('inventory')
        .selectAll()
        .where('tenant_id', '=', tenantId)
        .where('branch_id', '=', branchId)
        .where('product_id', '=', item.product_id)
        .where(item.variant_id ? 'variant_id' : 'variant_id', item.variant_id ? '=' : 'is', item.variant_id ?? null)
        .executeTakeFirst();

      if (!inventory || inventory.quantity < item.quantity) {
        throw new AppError(422, 'INSUFFICIENT_STOCK', `Insufficient stock for ${product.name}`);
      }

      // Calculate line-level discount
      let lineDiscount = 0;
      if (item.discount_type && item.discount_value) {
        lineDiscount = calculateDiscount({
          subtotal: item.unit_price * item.quantity,
          discountType: item.discount_type,
          discountValue: item.discount_value,
        });
      }

      const taxRate = Number(product.tax_rate ?? 0);
      const lineCalc = calculateLineItem({
        unitPrice: item.unit_price,
        quantity: item.quantity,
        discountAmount: lineDiscount,
        taxRate,
        isInterState: input.is_inter_state,
        isTaxInclusive,
      });

      subtotal += item.unit_price * item.quantity;
      totalTax += lineCalc.totalTax;

      saleItems.push({
        tenant_id: tenantId,
        product_id: item.product_id,
        variant_id: item.variant_id ?? null,
        product_name: product.name,
        hsn_sac_code: product.hsn_sac_code,
        quantity: item.quantity,
        unit_price: String(item.unit_price),
        discount_amount: String(lineDiscount),
        cgst_rate: String(lineCalc.cgstRate),
        sgst_rate: String(lineCalc.sgstRate),
        igst_rate: String(lineCalc.igstRate),
        cgst_amount: String(lineCalc.cgstAmount),
        sgst_amount: String(lineCalc.sgstAmount),
        igst_amount: String(lineCalc.igstAmount),
        line_total: String(lineCalc.lineTotal),
      });

      // Decrement inventory
      await trx
        .updateTable('inventory')
        .set({ quantity: inventory.quantity - item.quantity, updated_at: new Date() })
        .where('id', '=', inventory.id)
        .execute();
    }

    // Sale-level discount
    let saleDiscount = 0;
    let discountType: string | null = null;
    let discountValue: number | null = null;

    if (input.discount) {
      discountType = input.discount.type;
      discountValue = input.discount.value;
      saleDiscount = calculateDiscount({
        subtotal,
        discountType: input.discount.type,
        discountValue: input.discount.value,
      });

      const discountPercent = (saleDiscount / subtotal) * 100;
      checkDiscountApproval({
        discountPercent,
        maxDiscountPercent,
        approvedBy: input.discount.approved_by,
      });
    }

    const total = isTaxInclusive
      ? subtotal - saleDiscount
      : subtotal - saleDiscount + totalTax;

    // Check payment covers total
    const totalPayment = input.payments.reduce((sum, p) => sum + p.amount, 0);
    if (totalPayment < total) {
      throw new AppError(422, 'PAYMENT_SHORTFALL', 'Total payment amount is less than sale total');
    }

    // Generate invoice number
    const { invoiceNumber, financialYear, sequenceNumber } = await generateInvoiceNumber(tenantId, invoicePrefix, branchId, branchCode);

    // Create sale
    const sale = await trx
      .insertInto('sales')
      .values({
        tenant_id: tenantId,
        branch_id: branchId,
        customer_id: input.customer_id ?? null,
        cashier_id: cashierId,
        shift_id: shiftId,
        invoice_number: invoiceNumber,
        subtotal: String(subtotal),
        discount_amount: String(saleDiscount),
        discount_type: discountType,
        discount_value: discountValue !== null ? String(discountValue) : null,
        tax_amount: String(totalTax),
        total: String(total),
        status: 'completed',
        is_inter_state: input.is_inter_state,
        notes: input.notes ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Create sale items
    for (const item of saleItems) {
      await trx
        .insertInto('sale_items')
        .values({
          sale_id: sale.id,
          tenant_id: item.tenant_id as string,
          product_id: item.product_id as string,
          variant_id: item.variant_id as string | null,
          product_name: item.product_name as string,
          hsn_sac_code: item.hsn_sac_code as string | null,
          quantity: item.quantity as number,
          unit_price: item.unit_price as string,
          discount_amount: item.discount_amount as string,
          cgst_rate: item.cgst_rate as string | null,
          sgst_rate: item.sgst_rate as string | null,
          igst_rate: item.igst_rate as string | null,
          cgst_amount: item.cgst_amount as string | null,
          sgst_amount: item.sgst_amount as string | null,
          igst_amount: item.igst_amount as string | null,
          line_total: item.line_total as string,
        })
        .execute();
    }

    // Create payments
    for (const payment of input.payments) {
      await trx
        .insertInto('payments')
        .values({
          sale_id: sale.id,
          tenant_id: tenantId,
          method: payment.method,
          amount: String(payment.amount),
          reference_number: payment.reference ?? null,
          change_given: String(payment.change_given ?? 0),
        })
        .execute();
    }

    // Create invoice record
    const tenant = await trx
      .selectFrom('tenants')
      .selectAll()
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const customer = input.customer_id
      ? await trx.selectFrom('customers').selectAll().where('id', '=', input.customer_id).executeTakeFirst()
      : null;

    await trx
      .insertInto('invoices')
      .values({
        sale_id: sale.id,
        tenant_id: tenantId,
        branch_id: branchId,
        branch_code: branchCode ?? '',
        invoice_number: invoiceNumber,
        financial_year: financialYear,
        sequence_number: sequenceNumber,
        seller_gstin: tenant.gstin,
        seller_address: tenant.address,
        seller_state_code: tenant.state_code,
        buyer_name: customer?.name ?? null,
        buyer_phone: customer?.phone ?? null,
        buyer_gstin: customer?.gstin ?? null,
      })
      .execute();

    // Get cashier info
    const cashier = await trx
      .selectFrom('tenant_users')
      .select(['id', 'name'])
      .where('id', '=', cashierId)
      .executeTakeFirst();

    const insertedItems = await trx
      .selectFrom('sale_items')
      .selectAll()
      .where('sale_id', '=', sale.id)
      .execute();

    return {
      sale_id: sale.id,
      invoice_number: invoiceNumber,
      date: sale.sale_date,
      subtotal: Number(sale.subtotal),
      discount: Number(sale.discount_amount),
      tax_total: Number(sale.tax_amount),
      total: Number(sale.total),
      items: insertedItems.map((i) => ({
        product_id: i.product_id,
        product_name: i.product_name,
        variant_id: i.variant_id,
        quantity: i.quantity,
        unit_price: Number(i.unit_price),
        discount: Number(i.discount_amount),
        tax_amount: Number(i.cgst_amount ?? 0) + Number(i.sgst_amount ?? 0) + Number(i.igst_amount ?? 0),
        line_total: Number(i.line_total),
      })),
      tax_summary: {
        cgst: insertedItems.reduce((s, i) => s + Number(i.cgst_amount ?? 0), 0),
        sgst: insertedItems.reduce((s, i) => s + Number(i.sgst_amount ?? 0), 0),
        igst: insertedItems.reduce((s, i) => s + Number(i.igst_amount ?? 0), 0),
      },
      payments: input.payments,
      customer_id: input.customer_id ?? null,
      cashier: { id: cashierId, name: cashier?.name ?? '' },
      invoice_url: `/api/invoices/${sale.id}/pdf`,
    };
  });
}

export async function listSales(tenantId: string, filters: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  cashier_id?: string;
  customer_id?: string;
  branch_id?: string;
}) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom('sales')
    .leftJoin('customers', 'customers.id', 'sales.customer_id')
    .leftJoin('tenant_users', 'tenant_users.id', 'sales.cashier_id')
    .select([
      'sales.id as sale_id',
      'sales.invoice_number',
      'sales.sale_date',
      'sales.subtotal',
      'sales.discount_amount',
      'sales.tax_amount',
      'sales.total',
      'sales.status',
      'sales.branch_id',
      'customers.id as customer_id',
      'customers.name as customer_name',
      'tenant_users.id as cashier_id',
      'tenant_users.name as cashier_name',
    ])
    .where('sales.tenant_id', '=', tenantId);

  if (filters.from) query = query.where('sales.sale_date', '>=', new Date(filters.from));
  if (filters.to) query = query.where('sales.sale_date', '<=', new Date(filters.to + 'T23:59:59.999Z'));
  if (filters.cashier_id) query = query.where('sales.cashier_id', '=', filters.cashier_id);
  if (filters.customer_id) query = query.where('sales.customer_id', '=', filters.customer_id);
  if (filters.branch_id && filters.branch_id !== 'all') query = query.where('sales.branch_id', '=', filters.branch_id);

  const [sales, countResult] = await Promise.all([
    query.orderBy('sales.sale_date', 'desc').limit(limit).offset(offset).execute(),
    db.selectFrom('sales').select(db.fn.count('id').as('total')).where('tenant_id', '=', tenantId).executeTakeFirst(),
  ]);

  return {
    data: sales.map((s) => ({
      sale_id: s.sale_id,
      invoice_number: s.invoice_number,
      date: s.sale_date,
      customer: { id: s.customer_id, name: s.customer_name },
      cashier: { id: s.cashier_id, name: s.cashier_name },
      subtotal: Number(s.subtotal),
      discount: Number(s.discount_amount),
      tax_total: Number(s.tax_amount),
      total: Number(s.total),
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function getSaleById(tenantId: string, saleId: string) {
  const sale = await db
    .selectFrom('sales')
    .selectAll()
    .where('id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!sale) throw new AppError(404, 'NOT_FOUND', 'Sale not found');

  const [items, payments, customer, cashier, refunds] = await Promise.all([
    db.selectFrom('sale_items').selectAll().where('sale_id', '=', saleId).execute(),
    db.selectFrom('payments').selectAll().where('sale_id', '=', saleId).execute(),
    sale.customer_id
      ? db.selectFrom('customers').selectAll().where('id', '=', sale.customer_id).executeTakeFirst()
      : null,
    db.selectFrom('tenant_users').select(['id', 'name']).where('id', '=', sale.cashier_id).executeTakeFirst(),
    db.selectFrom('refunds').selectAll().where('original_sale_id', '=', saleId).where('tenant_id', '=', tenantId).execute(),
  ]);

  return {
    sale_id: sale.id,
    invoice_number: sale.invoice_number,
    date: sale.sale_date,
    customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone } : { id: null, name: null, phone: null },
    cashier: { id: cashier?.id ?? '', name: cashier?.name ?? '' },
    items: items.map((i) => ({
      sale_item_id: i.id,
      product_id: i.product_id,
      product_name: i.product_name,
      hsn_code: i.hsn_sac_code,
      variant_id: i.variant_id,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      discount: Number(i.discount_amount),
      tax_rate: Number(i.cgst_rate ?? 0) * 2 || Number(i.igst_rate ?? 0),
      tax_amount: Number(i.cgst_amount ?? 0) + Number(i.sgst_amount ?? 0) + Number(i.igst_amount ?? 0),
      line_total: Number(i.line_total),
    })),
    subtotal: Number(sale.subtotal),
    discount: Number(sale.discount_amount),
    tax_summary: {
      cgst: items.reduce((s, i) => s + Number(i.cgst_amount ?? 0), 0),
      sgst: items.reduce((s, i) => s + Number(i.sgst_amount ?? 0), 0),
      igst: items.reduce((s, i) => s + Number(i.igst_amount ?? 0), 0),
    },
    tax_total: Number(sale.tax_amount),
    total: Number(sale.total),
    payments: payments.map((p) => ({
      id: p.id,
      method: p.method,
      amount: Number(p.amount),
      reference: p.reference_number,
      change_given: Number(p.change_given),
    })),
    refunds: refunds.map((r) => ({
      refund_id: r.id,
      amount: Number(r.refund_amount),
      method: r.refund_method,
      date: r.created_at,
    })),
    is_inter_state: sale.is_inter_state,
    notes: sale.notes,
  };
}
