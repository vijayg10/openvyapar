import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import type { CreateRefundInput } from '../validators/refund.validators';

/**
 * Calculate the refund amount for a single item line.
 * Exported for unit testing.
 */
export function calculateItemRefundAmount(
  unitPrice: number,
  originalQuantity: number,
  lineTotal: number,
  refundQuantity: number,
): number {
  // Proportional: refund_amount = (lineTotal / originalQuantity) * refundQuantity
  // This accounts for any discounts/tax baked into the line total
  const perUnitTotal = lineTotal / originalQuantity;
  return Math.round(perUnitTotal * refundQuantity * 100) / 100;
}

export async function processRefund(
  tenantId: string,
  saleId: string,
  data: CreateRefundInput,
  processedBy: string,
) {
  return db.transaction().execute(async (trx) => {
    // 1. Validate original sale exists and is completed
    const sale = await trx
      .selectFrom('sales')
      .selectAll()
      .where('id', '=', saleId)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!sale) {
      throw new AppError(404, 'NOT_FOUND', 'Sale not found');
    }

    if (sale.status !== 'completed' && sale.status !== 'partially_refunded') {
      throw new AppError(422, 'INVALID_SALE_STATUS', 'Only completed or partially refunded sales can be refunded');
    }

    // 2. Validate each item
    let totalRefundAmount = 0;
    const refundItemsData: Array<{
      sale_item_id: string;
      quantity: number;
      refund_amount: number;
      product_id: string;
      variant_id: string | null;
      original_quantity: number;
    }> = [];

    for (const item of data.items) {
      const saleItem = await trx
        .selectFrom('sale_items')
        .selectAll()
        .where('id', '=', item.sale_item_id)
        .where('sale_id', '=', saleId)
        .executeTakeFirst();

      if (!saleItem) {
        throw new AppError(404, 'NOT_FOUND', `Sale item not found: ${item.sale_item_id}`);
      }

      // Check already refunded quantity for this item
      const alreadyRefunded = await trx
        .selectFrom('refund_items')
        .innerJoin('refunds', 'refunds.id', 'refund_items.refund_id')
        .select(db.fn.sum('refund_items.quantity').as('total_refunded'))
        .where('refund_items.sale_item_id', '=', item.sale_item_id)
        .where('refunds.tenant_id', '=', tenantId)
        .where('refunds.status', '=', 'completed')
        .executeTakeFirst();

      const totalRefunded = Number(alreadyRefunded?.total_refunded ?? 0);
      const remaining = saleItem.quantity - totalRefunded;

      if (item.quantity > remaining) {
        throw new AppError(
          422,
          'REFUND_QUANTITY_EXCEEDED',
          `Cannot refund ${item.quantity} of "${saleItem.product_name}". Only ${remaining} remaining.`,
        );
      }

      // 3. Calculate refund amount proportionally
      const refundAmount = calculateItemRefundAmount(
        Number(saleItem.unit_price),
        saleItem.quantity,
        Number(saleItem.line_total),
        item.quantity,
      );

      totalRefundAmount += refundAmount;

      refundItemsData.push({
        sale_item_id: item.sale_item_id,
        quantity: item.quantity,
        refund_amount: refundAmount,
        product_id: saleItem.product_id,
        variant_id: saleItem.variant_id,
        original_quantity: saleItem.quantity,
      });
    }

    totalRefundAmount = Math.round(totalRefundAmount * 100) / 100;

    // 4. Check if approval is needed
    const tenant = await trx
      .selectFrom('tenants')
      .select('settings')
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    const refundApprovalThreshold = (settings.refund_approval_threshold as number) ?? Infinity;

    if (totalRefundAmount > refundApprovalThreshold && !data.approved_by) {
      throw new AppError(
        422,
        'APPROVAL_REQUIRED',
        `Refund of ${totalRefundAmount} exceeds approval threshold of ${refundApprovalThreshold}. Manager approval required.`,
      );
    }

    // 5. Create refund record
    const refund = await trx
      .insertInto('refunds')
      .values({
        tenant_id: tenantId,
        original_sale_id: saleId,
        processed_by: processedBy,
        approved_by: data.approved_by ?? null,
        refund_amount: String(totalRefundAmount),
        refund_method: data.refund_method,
        reason: data.reason,
        status: 'completed',
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Create refund items
    for (const item of refundItemsData) {
      await trx
        .insertInto('refund_items')
        .values({
          refund_id: refund.id,
          sale_item_id: item.sale_item_id,
          quantity: item.quantity,
          refund_amount: String(item.refund_amount),
        })
        .execute();
    }

    // 6. Restock inventory for returned items
    for (const item of refundItemsData) {
      await trx
        .updateTable('inventory')
        .set((eb: any) => ({
          quantity: eb('quantity', '+', item.quantity),
          updated_at: new Date(),
        }))
        .where('tenant_id', '=', tenantId)
        .where('product_id', '=', item.product_id)
        .where(
          item.variant_id ? 'variant_id' : 'variant_id',
          item.variant_id ? '=' : 'is',
          item.variant_id ?? null,
        )
        .execute();
    }

    // 7. If credit_note, update customer credit_balance
    if (data.refund_method === 'credit_note' && sale.customer_id) {
      const customer = await trx
        .selectFrom('customers')
        .select('credit_balance')
        .where('id', '=', sale.customer_id)
        .where('tenant_id', '=', tenantId)
        .executeTakeFirst();

      if (customer) {
        const newBalance = Number(customer.credit_balance) + totalRefundAmount;
        await trx
          .updateTable('customers')
          .set({
            credit_balance: String(newBalance),
            updated_at: new Date(),
          })
          .where('id', '=', sale.customer_id)
          .where('tenant_id', '=', tenantId)
          .execute();
      }
    }

    // 8. Determine if sale is fully or partially refunded
    // Check all sale items to see if everything has been refunded
    const allSaleItems = await trx
      .selectFrom('sale_items')
      .select(['id', 'quantity'])
      .where('sale_id', '=', saleId)
      .execute();

    let fullyRefunded = true;
    for (const si of allSaleItems) {
      const refundedResult = await trx
        .selectFrom('refund_items')
        .innerJoin('refunds', 'refunds.id', 'refund_items.refund_id')
        .select(db.fn.sum('refund_items.quantity').as('total_refunded'))
        .where('refund_items.sale_item_id', '=', si.id)
        .where('refunds.tenant_id', '=', tenantId)
        .where('refunds.status', '=', 'completed')
        .executeTakeFirst();

      const totalItemRefunded = Number(refundedResult?.total_refunded ?? 0);
      if (totalItemRefunded < si.quantity) {
        fullyRefunded = false;
        break;
      }
    }

    const newStatus = fullyRefunded ? 'refunded' : 'partially_refunded';
    await trx
      .updateTable('sales')
      .set({ status: newStatus })
      .where('id', '=', saleId)
      .execute();

    // 9. Return refund details
    return {
      refund_id: refund.id,
      original_sale_id: saleId,
      refund_amount: totalRefundAmount,
      refund_method: data.refund_method,
      reason: data.reason,
      status: refund.status,
      sale_status: newStatus,
      items: refundItemsData.map((item) => ({
        sale_item_id: item.sale_item_id,
        quantity: item.quantity,
        refund_amount: item.refund_amount,
      })),
      processed_by: processedBy,
      approved_by: data.approved_by ?? null,
      created_at: refund.created_at,
    };
  });
}

export async function listRefunds(tenantId: string, filters: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
}) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom('refunds')
    .leftJoin('sales', 'sales.id', 'refunds.original_sale_id')
    .leftJoin('tenant_users', 'tenant_users.id', 'refunds.processed_by')
    .select([
      'refunds.id as refund_id',
      'refunds.original_sale_id',
      'sales.invoice_number',
      'refunds.refund_amount',
      'refunds.refund_method',
      'refunds.reason',
      'refunds.status',
      'tenant_users.name as processed_by_name',
      'refunds.created_at',
    ])
    .where('refunds.tenant_id', '=', tenantId);

  if (filters.from) query = query.where('refunds.created_at', '>=', new Date(filters.from));
  if (filters.to) query = query.where('refunds.created_at', '<=', new Date(filters.to + 'T23:59:59.999Z'));

  const [refunds, countResult] = await Promise.all([
    query.orderBy('refunds.created_at', 'desc').limit(limit).offset(offset).execute(),
    db.selectFrom('refunds').select(db.fn.count('id').as('total')).where('tenant_id', '=', tenantId).executeTakeFirst(),
  ]);

  return {
    data: refunds.map((r) => ({
      refund_id: r.refund_id,
      original_sale_id: r.original_sale_id,
      invoice_number: r.invoice_number,
      refund_amount: Number(r.refund_amount),
      refund_method: r.refund_method,
      reason: r.reason,
      status: r.status,
      processed_by: r.processed_by_name,
      created_at: r.created_at,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}
