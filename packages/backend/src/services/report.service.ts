import { db } from '../config/database';
import { sql } from 'kysely';

/** Apply branch_id filter to a query builder. When branchId is 'all' or undefined, no filter is applied. */
function applyBranchFilter<T>(query: T, branchId: string | undefined, column = 'branch_id'): T {
  if (!branchId || branchId === 'all') return query;
  return (query as any).where(column, '=', branchId) as T;
}

export async function getDashboard(tenantId: string, branchId?: string) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [salesMetrics, refundMetrics, paymentBreakdown, topProducts, topCategories, openShifts, lowStock] =
    await Promise.all([
      // Today's sales metrics
      applyBranchFilter(db
        .selectFrom('sales')
        .select([
          db.fn.count('id').as('total_transactions'),
          db.fn.sum('total').as('total_sales'),
          db.fn.avg('total').as('avg_ticket'),
        ])
        .where('tenant_id', '=', tenantId)
        .where('status', 'in', ['completed', 'partially_refunded'])
        .where('sale_date', '>=', todayStart)
        .where('sale_date', '<=', todayEnd), branchId)
        .executeTakeFirst(),

      // Today's refunds
      (() => {
        let q = db
          .selectFrom('refunds')
          .innerJoin('sales', 'sales.id', 'refunds.original_sale_id')
          .select([
            db.fn.count('refunds.id').as('refund_count'),
            db.fn.sum('refunds.refund_amount').as('total_refunds'),
          ])
          .where('refunds.tenant_id', '=', tenantId)
          .where('refunds.status', '=', 'completed')
          .where('refunds.created_at', '>=', todayStart)
          .where('refunds.created_at', '<=', todayEnd);
        if (branchId && branchId !== 'all') {
          q = q.where('sales.branch_id', '=', branchId);
        }
        return q.executeTakeFirst();
      })(),

      // Payment method breakdown
      applyBranchFilter(db
        .selectFrom('payments')
        .innerJoin('sales', 'sales.id', 'payments.sale_id')
        .select([
          'payments.method',
          db.fn.sum('payments.amount').as('total'),
          db.fn.count('payments.id').as('count'),
        ])
        .where('payments.tenant_id', '=', tenantId)
        .where('sales.sale_date', '>=', todayStart)
        .where('sales.sale_date', '<=', todayEnd)
        .groupBy('payments.method'), branchId, 'sales.branch_id')
        .execute(),

      // Top 5 products by quantity sold today
      applyBranchFilter(db
        .selectFrom('sale_items')
        .innerJoin('sales', 'sales.id', 'sale_items.sale_id')
        .select([
          'sale_items.product_name',
          'sale_items.product_id',
          db.fn.sum('sale_items.quantity').as('total_quantity'),
          db.fn.sum('sale_items.line_total').as('total_revenue'),
        ])
        .where('sale_items.tenant_id', '=', tenantId)
        .where('sales.status', 'in', ['completed', 'partially_refunded'])
        .where('sales.sale_date', '>=', todayStart)
        .where('sales.sale_date', '<=', todayEnd)
        .groupBy(['sale_items.product_id', 'sale_items.product_name'])
        .orderBy(db.fn.sum('sale_items.quantity'), 'desc')
        .limit(5), branchId, 'sales.branch_id')
        .execute(),

      // Top 5 categories by revenue today
      applyBranchFilter(db
        .selectFrom('sale_items')
        .innerJoin('sales', 'sales.id', 'sale_items.sale_id')
        .innerJoin('products', 'products.id', 'sale_items.product_id')
        .leftJoin('product_categories', 'product_categories.id', 'products.category_id')
        .select([
          'product_categories.name as category_name',
          db.fn.sum('sale_items.line_total').as('total_revenue'),
        ])
        .where('sale_items.tenant_id', '=', tenantId)
        .where('sales.status', 'in', ['completed', 'partially_refunded'])
        .where('sales.sale_date', '>=', todayStart)
        .where('sales.sale_date', '<=', todayEnd)
        .groupBy('product_categories.name')
        .orderBy(db.fn.sum('sale_items.line_total'), 'desc')
        .limit(5), branchId, 'sales.branch_id')
        .execute(),

      // Open shifts count
      applyBranchFilter(db
        .selectFrom('shifts')
        .select(db.fn.count('id').as('count'))
        .where('tenant_id', '=', tenantId)
        .where('status', '=', 'open'), branchId)
        .executeTakeFirst(),

      // Low stock count
      applyBranchFilter(db
        .selectFrom('inventory')
        .innerJoin('products', (join) =>
          join
            .onRef('products.id', '=', 'inventory.product_id')
            .on('products.tenant_id', '=', tenantId),
        )
        .select(db.fn.count('inventory.id').as('count'))
        .where('inventory.tenant_id', '=', tenantId)
        .where('products.is_active', '=', true)
        .whereRef('inventory.quantity', '<=', 'inventory.low_stock_threshold'), branchId, 'inventory.branch_id')
        .executeTakeFirst(),
    ]);

  const totalSales = Number(salesMetrics?.total_sales ?? 0);
  const totalRefunds = Number(refundMetrics?.total_refunds ?? 0);

  return {
    today: {
      total_sales: totalSales,
      total_transactions: Number(salesMetrics?.total_transactions ?? 0),
      avg_ticket: Number(salesMetrics?.avg_ticket ?? 0),
      total_refunds: totalRefunds,
      refund_count: Number(refundMetrics?.refund_count ?? 0),
      net_sales: totalSales - totalRefunds,
    },
    payment_breakdown: paymentBreakdown.map((p) => ({
      method: p.method,
      total: Number(p.total),
      count: Number(p.count),
    })),
    top_products: topProducts.map((p) => ({
      product_id: p.product_id,
      product_name: p.product_name,
      total_quantity: Number(p.total_quantity),
      total_revenue: Number(p.total_revenue),
    })),
    top_categories: topCategories.map((c) => ({
      category_name: c.category_name ?? 'Uncategorized',
      total_revenue: Number(c.total_revenue),
    })),
    open_shifts: Number(openShifts?.count ?? 0),
    low_stock_count: Number(lowStock?.count ?? 0),
  };
}

export async function getSalesReport(tenantId: string, filters: {
  from: string;
  to: string;
  cashier_id?: string;
  group_by?: 'day' | 'week' | 'month';
}, branchId?: string) {
  const fromDate = new Date(filters.from);
  const toDate = new Date(filters.to + 'T23:59:59.999Z');
  const groupBy = filters.group_by ?? 'day';

  let dateExpr: any;
  if (groupBy === 'day') {
    dateExpr = sql`DATE(sales.sale_date)`;
  } else if (groupBy === 'week') {
    dateExpr = sql`DATE_TRUNC('week', sales.sale_date)::date`;
  } else {
    dateExpr = sql`DATE_TRUNC('month', sales.sale_date)::date`;
  }

  let query = db
    .selectFrom('sales')
    .select([
      dateExpr.as('period'),
      db.fn.count('id').as('transactions'),
      db.fn.sum('total').as('total_sales'),
      db.fn.sum('discount_amount').as('total_discount'),
      db.fn.sum('tax_amount').as('total_tax'),
      db.fn.avg('total').as('avg_ticket'),
    ])
    .where('tenant_id', '=', tenantId)
    .where('status', 'in', ['completed', 'partially_refunded'])
    .where('sale_date', '>=', fromDate)
    .where('sale_date', '<=', toDate)
    .groupBy(dateExpr)
    .orderBy(dateExpr, 'asc');

  if (filters.cashier_id) {
    query = query.where('cashier_id', '=', filters.cashier_id) as any;
  }

  query = applyBranchFilter(query, branchId);

  const rows = await query.execute();

  return {
    data: rows.map((r: any) => ({
      period: r.period,
      transactions: Number(r.transactions),
      total_sales: Number(r.total_sales),
      total_discount: Number(r.total_discount),
      total_tax: Number(r.total_tax),
      avg_ticket: Number(r.avg_ticket),
    })),
    filters: {
      from: filters.from,
      to: filters.to,
      cashier_id: filters.cashier_id ?? null,
      group_by: groupBy,
    },
  };
}

export async function getProductReport(tenantId: string, filters: {
  from: string;
  to: string;
  category_id?: string;
}, branchId?: string) {
  const fromDate = new Date(filters.from);
  const toDate = new Date(filters.to + 'T23:59:59.999Z');

  let query = db
    .selectFrom('sale_items')
    .innerJoin('sales', 'sales.id', 'sale_items.sale_id')
    .innerJoin('products', 'products.id', 'sale_items.product_id')
    .leftJoin('product_categories', 'product_categories.id', 'products.category_id')
    .select([
      'sale_items.product_id',
      'sale_items.product_name',
      'product_categories.name as category_name',
      'products.sku',
      db.fn.sum('sale_items.quantity').as('total_quantity'),
      db.fn.sum('sale_items.line_total').as('total_revenue'),
      db.fn.sum('sale_items.discount_amount').as('total_discount'),
      db.fn.count(sql`DISTINCT sales.id`).as('transaction_count'),
    ])
    .where('sale_items.tenant_id', '=', tenantId)
    .where('sales.status', 'in', ['completed', 'partially_refunded'])
    .where('sales.sale_date', '>=', fromDate)
    .where('sales.sale_date', '<=', toDate)
    .groupBy([
      'sale_items.product_id',
      'sale_items.product_name',
      'product_categories.name',
      'products.sku',
    ])
    .orderBy(db.fn.sum('sale_items.line_total'), 'desc');

  if (filters.category_id) {
    query = query.where('products.category_id', '=', filters.category_id) as any;
  }

  query = applyBranchFilter(query, branchId, 'sales.branch_id');

  const rows = await query.execute();

  return {
    data: rows.map((r) => ({
      product_id: r.product_id,
      product_name: r.product_name,
      category: r.category_name ?? 'Uncategorized',
      sku: r.sku,
      total_quantity: Number(r.total_quantity),
      total_revenue: Number(r.total_revenue),
      total_discount: Number(r.total_discount),
      transaction_count: Number(r.transaction_count),
    })),
  };
}

export async function getTaxReport(tenantId: string, filters: {
  from: string;
  to: string;
}, branchId?: string) {
  const fromDate = new Date(filters.from);
  const toDate = new Date(filters.to + 'T23:59:59.999Z');

  // B2C small (no GSTIN, total <= 2.5 lakhs)
  const b2cSmall = await applyBranchFilter(db
    .selectFrom('sales')
    .leftJoin('customers', 'customers.id', 'sales.customer_id')
    .select([
      db.fn.count('sales.id').as('count'),
      db.fn.sum('sales.total').as('total'),
      db.fn.sum('sales.tax_amount').as('total_tax'),
    ])
    .where('sales.tenant_id', '=', tenantId)
    .where('sales.status', 'in', ['completed', 'partially_refunded'])
    .where('sales.sale_date', '>=', fromDate)
    .where('sales.sale_date', '<=', toDate)
    .where((eb) =>
      eb.or([
        eb('customers.gstin', 'is', null),
        eb('sales.customer_id', 'is', null),
      ]),
    ), branchId, 'sales.branch_id')
    .executeTakeFirst();

  // B2B (customer has GSTIN)
  const b2b = await applyBranchFilter(db
    .selectFrom('sales')
    .innerJoin('customers', 'customers.id', 'sales.customer_id')
    .select([
      db.fn.count('sales.id').as('count'),
      db.fn.sum('sales.total').as('total'),
      db.fn.sum('sales.tax_amount').as('total_tax'),
    ])
    .where('sales.tenant_id', '=', tenantId)
    .where('sales.status', 'in', ['completed', 'partially_refunded'])
    .where('sales.sale_date', '>=', fromDate)
    .where('sales.sale_date', '<=', toDate)
    .where('customers.gstin', 'is not', null), branchId, 'sales.branch_id')
    .executeTakeFirst();

  // HSN summary
  const hsnSummary = await applyBranchFilter(db
    .selectFrom('sale_items')
    .innerJoin('sales', 'sales.id', 'sale_items.sale_id')
    .select([
      'sale_items.hsn_sac_code',
      db.fn.sum('sale_items.quantity').as('total_quantity'),
      db.fn.sum('sale_items.line_total').as('taxable_value'),
      db.fn.sum('sale_items.cgst_amount').as('total_cgst'),
      db.fn.sum('sale_items.sgst_amount').as('total_sgst'),
      db.fn.sum('sale_items.igst_amount').as('total_igst'),
    ])
    .where('sale_items.tenant_id', '=', tenantId)
    .where('sales.status', 'in', ['completed', 'partially_refunded'])
    .where('sales.sale_date', '>=', fromDate)
    .where('sales.sale_date', '<=', toDate)
    .groupBy('sale_items.hsn_sac_code')
    .orderBy('sale_items.hsn_sac_code', 'asc'), branchId, 'sales.branch_id')
    .execute();

  return {
    period: { from: filters.from, to: filters.to },
    b2c_small: {
      count: Number(b2cSmall?.count ?? 0),
      total: Number(b2cSmall?.total ?? 0),
      total_tax: Number(b2cSmall?.total_tax ?? 0),
    },
    b2b: {
      count: Number(b2b?.count ?? 0),
      total: Number(b2b?.total ?? 0),
      total_tax: Number(b2b?.total_tax ?? 0),
    },
    hsn_summary: hsnSummary.map((h) => ({
      hsn_code: h.hsn_sac_code,
      total_quantity: Number(h.total_quantity),
      taxable_value: Number(h.taxable_value),
      cgst: Number(h.total_cgst ?? 0),
      sgst: Number(h.total_sgst ?? 0),
      igst: Number(h.total_igst ?? 0),
      total_tax: Number(h.total_cgst ?? 0) + Number(h.total_sgst ?? 0) + Number(h.total_igst ?? 0),
    })),
  };
}

export async function getInventoryReport(tenantId: string, branchId?: string) {
  const items = await applyBranchFilter(db
    .selectFrom('inventory')
    .innerJoin('products', (join) =>
      join
        .onRef('products.id', '=', 'inventory.product_id')
        .on('products.tenant_id', '=', tenantId),
    )
    .leftJoin('product_variants', (join) =>
      join
        .onRef('product_variants.id', '=', 'inventory.variant_id')
        .on('product_variants.tenant_id', '=', tenantId),
    )
    .leftJoin('product_categories', 'product_categories.id', 'products.category_id')
    .select([
      'inventory.product_id',
      'products.name as product_name',
      'products.sku',
      'product_categories.name as category_name',
      'inventory.variant_id',
      'product_variants.name as variant_name',
      'inventory.quantity',
      'products.cost_price',
      'products.selling_price',
      'inventory.low_stock_threshold',
    ])
    .where('inventory.tenant_id', '=', tenantId)
    .where('products.is_active', '=', true)
    .orderBy('products.name', 'asc'), branchId, 'inventory.branch_id')
    .execute();

  let totalCostValue = 0;
  let totalRetailValue = 0;

  const data = items.map((item) => {
    const costPrice = Number(item.cost_price ?? 0);
    const sellingPrice = Number(item.selling_price);
    const quantity = item.quantity;
    const costValue = costPrice * quantity;
    const retailValue = sellingPrice * quantity;

    totalCostValue += costValue;
    totalRetailValue += retailValue;

    return {
      product_id: item.product_id,
      product_name: item.product_name,
      sku: item.sku,
      category: item.category_name ?? 'Uncategorized',
      variant_id: item.variant_id,
      variant_name: item.variant_name,
      quantity,
      cost_price: costPrice,
      selling_price: sellingPrice,
      cost_value: costValue,
      retail_value: retailValue,
      is_low_stock: quantity <= item.low_stock_threshold,
    };
  });

  return {
    data,
    summary: {
      total_items: data.length,
      total_units: data.reduce((sum, d) => sum + d.quantity, 0),
      total_cost_value: Math.round(totalCostValue * 100) / 100,
      total_retail_value: Math.round(totalRetailValue * 100) / 100,
    },
  };
}

export async function getCashierReport(tenantId: string, filters: {
  from: string;
  to: string;
  cashier_id?: string;
}, branchId?: string) {
  const fromDate = new Date(filters.from);
  const toDate = new Date(filters.to + 'T23:59:59.999Z');

  let query = db
    .selectFrom('sales')
    .innerJoin('tenant_users', 'tenant_users.id', 'sales.cashier_id')
    .select([
      'sales.cashier_id',
      'tenant_users.name as cashier_name',
      db.fn.count('sales.id').as('total_transactions'),
      db.fn.sum('sales.total').as('total_sales'),
      db.fn.avg('sales.total').as('avg_ticket'),
      db.fn.sum('sales.discount_amount').as('total_discount'),
    ])
    .where('sales.tenant_id', '=', tenantId)
    .where('sales.status', 'in', ['completed', 'partially_refunded'])
    .where('sales.sale_date', '>=', fromDate)
    .where('sales.sale_date', '<=', toDate)
    .groupBy(['sales.cashier_id', 'tenant_users.name'])
    .orderBy(db.fn.sum('sales.total'), 'desc');

  if (filters.cashier_id) {
    query = query.where('sales.cashier_id', '=', filters.cashier_id) as any;
  }

  query = applyBranchFilter(query, branchId, 'sales.branch_id');

  const rows = await query.execute();

  return {
    data: rows.map((r) => ({
      cashier_id: r.cashier_id,
      cashier_name: r.cashier_name,
      total_transactions: Number(r.total_transactions),
      total_sales: Number(r.total_sales),
      avg_ticket: Number(r.avg_ticket),
      total_discount: Number(r.total_discount),
    })),
    filters: {
      from: filters.from,
      to: filters.to,
      cashier_id: filters.cashier_id ?? null,
    },
  };
}
