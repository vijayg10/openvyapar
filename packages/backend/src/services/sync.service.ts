import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import { calculateLineItem } from '../utils/gst-calculator';
import { generateInvoiceNumber } from '../utils/invoice-number';
import { calculateDiscount } from './discount.service';
import type { OfflineTransaction } from '../validators/sync.validator';

interface SyncResult {
  temp_invoice_number: string;
  permanent_invoice_number: string;
  sale_id: string;
  status: string;
}

interface SyncConflictResult {
  temp_invoice_number: string;
  sale_id: string;
  conflict_type: string;
  details: Record<string, unknown>;
}

export async function getCatalog(tenantId: string, branchId?: string) {
  const [products, variants, categories, taxConfigs, tenantRow] = await Promise.all([
    db
      .selectFrom('products')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('is_active', '=', true)
      .execute(),
    db
      .selectFrom('product_variants')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('is_active', '=', true)
      .execute(),
    db
      .selectFrom('product_categories')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .execute(),
    db
      .selectFrom('tax_configs')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .execute(),
    db
      .selectFrom('tenants')
      .select('settings')
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow(),
  ]);

  const settings = (tenantRow.settings ?? {}) as Record<string, unknown>;

  return {
    products,
    variants,
    categories,
    tax_configs: taxConfigs,
    tenant_settings: {
      offline_enabled: settings.offline_enabled ?? false,
      offline_max_discount_percent: settings.offline_max_discount_percent ?? 10,
      offline_max_duration_hours: settings.offline_max_duration_hours ?? 48,
      offline_catalog_sync_interval_minutes: settings.offline_catalog_sync_interval_minutes ?? 15,
    },
    synced_at: new Date().toISOString(),
  };
}

export async function processOfflineTransactions(
  tenantId: string,
  cashierId: string,
  terminalId: string,
  transactions: OfflineTransaction[]
) {
  const synced: SyncResult[] = [];
  const conflicts: SyncConflictResult[] = [];

  for (const txn of transactions) {
    const result = await processOneTransaction(tenantId, cashierId, terminalId, txn, conflicts);
    if (result) {
      synced.push(result);
    }
  }

  return { synced, conflicts };
}

async function processOneTransaction(
  tenantId: string,
  cashierId: string,
  _terminalId: string,
  txn: OfflineTransaction,
  conflicts: SyncConflictResult[]
): Promise<SyncResult | null> {
  return db.transaction().execute(async (trx) => {
    // Get tenant settings
    const tenant = await trx
      .selectFrom('tenants')
      .selectAll()
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    const isTaxInclusive = (settings.tax_inclusive_pricing as boolean) ?? false;
    const invoicePrefix = (settings.invoice_prefix as string) ?? 'INV';

    // Get branch info for invoice number
    const branch = await trx
      .selectFrom('branches')
      .select(['id', 'code'])
      .where('id', '=', txn.branch_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!branch) {
      throw new AppError(404, 'NOT_FOUND', `Branch not found: ${txn.branch_id}`);
    }

    // Build sale items with tax calculations
    let subtotal = 0;
    let totalTax = 0;
    const saleItems: Array<Record<string, unknown>> = [];
    const stockConflicts: Array<{ productId: string; expected: number; actual: number }> = [];

    for (const item of txn.items) {
      const product = await trx
        .selectFrom('products')
        .selectAll()
        .where('id', '=', item.product_id)
        .where('tenant_id', '=', tenantId)
        .executeTakeFirst();

      if (!product) {
        // Product was deleted while offline — record conflict but skip item
        conflicts.push({
          temp_invoice_number: txn.temp_invoice_number,
          sale_id: '',
          conflict_type: 'product_deleted',
          details: { product_id: item.product_id },
        });
        continue;
      }

      if (!product.is_active) {
        conflicts.push({
          temp_invoice_number: txn.temp_invoice_number,
          sale_id: '',
          conflict_type: 'product_deactivated',
          details: { product_id: item.product_id, product_name: product.name },
        });
      }

      // Check and update inventory — allow negative stock for offline sync
      const inventory = await trx
        .selectFrom('inventory')
        .selectAll()
        .where('tenant_id', '=', tenantId)
        .where('branch_id', '=', txn.branch_id)
        .where('product_id', '=', item.product_id)
        .where(item.variant_id ? 'variant_id' : 'variant_id', item.variant_id ? '=' : 'is', item.variant_id ?? null)
        .executeTakeFirst();

      const currentQty = inventory?.quantity ?? 0;
      const newQty = currentQty - item.quantity;

      if (newQty < 0) {
        stockConflicts.push({
          productId: item.product_id,
          expected: item.quantity,
          actual: newQty,
        });
      }

      if (inventory) {
        await trx
          .updateTable('inventory')
          .set({ quantity: newQty, updated_at: new Date() })
          .where('id', '=', inventory.id)
          .execute();
      }

      const taxRate = Number(product.tax_rate ?? 0);
      const lineCalc = calculateLineItem({
        unitPrice: item.unit_price,
        quantity: item.quantity,
        discountAmount: 0,
        taxRate,
        isInterState: txn.is_inter_state,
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
        discount_amount: String(0),
        cgst_rate: String(lineCalc.cgstRate),
        sgst_rate: String(lineCalc.sgstRate),
        igst_rate: String(lineCalc.igstRate),
        cgst_amount: String(lineCalc.cgstAmount),
        sgst_amount: String(lineCalc.sgstAmount),
        igst_amount: String(lineCalc.igstAmount),
        line_total: String(lineCalc.lineTotal),
      });
    }

    // If no valid items remained (all products deleted), skip this transaction
    if (saleItems.length === 0) {
      return null;
    }

    // Sale-level discount
    let saleDiscount = 0;
    let discountType: string | null = null;
    let discountValue: number | null = null;

    if (txn.discount_type && txn.discount_value) {
      discountType = txn.discount_type === 'percentage' ? 'percent' : txn.discount_type;
      discountValue = txn.discount_value;
      saleDiscount = calculateDiscount({
        subtotal,
        discountType: discountType as 'flat' | 'percent',
        discountValue: txn.discount_value,
      });
    }

    const total = isTaxInclusive
      ? subtotal - saleDiscount
      : subtotal - saleDiscount + totalTax;

    // Generate permanent invoice number
    const { invoiceNumber, financialYear, sequenceNumber } = await generateInvoiceNumber(
      tenantId,
      invoicePrefix,
      txn.branch_id,
      branch.code
    );

    // Create sale
    const sale = await trx
      .insertInto('sales')
      .values({
        tenant_id: tenantId,
        branch_id: txn.branch_id,
        customer_id: txn.customer_id ?? null,
        cashier_id: cashierId,
        shift_id: null,
        invoice_number: invoiceNumber,
        sale_date: new Date(txn.sale_date),
        subtotal: String(subtotal),
        discount_amount: String(saleDiscount),
        discount_type: discountType,
        discount_value: discountValue !== null ? String(discountValue) : null,
        tax_amount: String(totalTax),
        total: String(total),
        status: 'completed',
        is_inter_state: txn.is_inter_state,
        notes: `Offline sale synced. Terminal: ${_terminalId}. Original: ${txn.temp_invoice_number}`,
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
    for (const payment of txn.payments) {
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
    const customer = txn.customer_id
      ? await trx.selectFrom('customers').selectAll().where('id', '=', txn.customer_id).executeTakeFirst()
      : null;

    await trx
      .insertInto('invoices')
      .values({
        sale_id: sale.id,
        tenant_id: tenantId,
        branch_id: txn.branch_id,
        branch_code: branch.code,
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

    // Record stock conflicts
    for (const sc of stockConflicts) {
      await trx
        .insertInto('sync_conflicts')
        .values({
          tenant_id: tenantId,
          branch_id: txn.branch_id,
          conflict_type: 'stock_negative',
          offline_invoice_number: txn.temp_invoice_number,
          synced_sale_id: sale.id,
          transaction_data: JSON.stringify(txn),
          details: JSON.stringify({
            product_id: sc.productId,
            expected_stock: sc.expected,
            actual_stock: sc.actual,
          }),
        })
        .execute();

      conflicts.push({
        temp_invoice_number: txn.temp_invoice_number,
        sale_id: sale.id,
        conflict_type: 'stock_negative',
        details: {
          product_id: sc.productId,
          expected_stock: sc.expected,
          actual_stock: sc.actual,
        },
      });
    }

    // Record product_deactivated / product_deleted conflicts with sale_id
    // Update any previously pushed conflicts for this temp_invoice_number that have empty sale_id
    for (const c of conflicts) {
      if (c.temp_invoice_number === txn.temp_invoice_number && c.sale_id === '') {
        c.sale_id = sale.id;
        // Also persist to DB
        await trx
          .insertInto('sync_conflicts')
          .values({
            tenant_id: tenantId,
            branch_id: txn.branch_id,
            conflict_type: c.conflict_type,
            offline_invoice_number: txn.temp_invoice_number,
            synced_sale_id: sale.id,
            transaction_data: JSON.stringify(txn),
            details: JSON.stringify(c.details),
          })
          .execute();
      }
    }

    return {
      temp_invoice_number: txn.temp_invoice_number,
      permanent_invoice_number: invoiceNumber,
      sale_id: sale.id,
      status: 'success',
    };
  });
}
