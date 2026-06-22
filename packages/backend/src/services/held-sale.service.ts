import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

export async function holdSale(tenantId: string, cashierId: string, branchId: string, data: {
  items: Array<{ product_id: string; variant_id?: string | null; quantity: number; unit_price: number }>;
  customer_id?: string | null;
  notes?: string | null;
}) {
  const estimatedTotal = data.items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);

  const held = await db
    .insertInto('held_sales')
    .values({
      tenant_id: tenantId,
      branch_id: branchId,
      cashier_id: cashierId,
      cart_data: JSON.stringify(data.items),
      customer_id: data.customer_id ?? null,
      notes: data.notes ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    held_sale_id: held.id,
    held_at: held.created_at,
    item_count: data.items.length,
    estimated_total: estimatedTotal,
    notes: held.notes,
  };
}

export async function listHeldSales(tenantId: string, branchId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;

  const [held, countResult] = await Promise.all([
    db
      .selectFrom('held_sales')
      .leftJoin('tenant_users', 'tenant_users.id', 'held_sales.cashier_id')
      .leftJoin('customers', 'customers.id', 'held_sales.customer_id')
      .select([
        'held_sales.id',
        'held_sales.created_at',
        'held_sales.cart_data',
        'held_sales.notes',
        'tenant_users.id as cashier_id',
        'tenant_users.name as cashier_name',
        'customers.id as customer_id',
        'customers.name as customer_name',
      ])
      .where('held_sales.tenant_id', '=', tenantId)
      .where('held_sales.branch_id', '=', branchId)
      .orderBy('held_sales.created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute(),
    db
      .selectFrom('held_sales')
      .select(db.fn.count('id').as('total'))
      .where('tenant_id', '=', tenantId)
      .where('branch_id', '=', branchId)
      .executeTakeFirst(),
  ]);

  return {
    data: held.map((h) => {
      const items = (typeof h.cart_data === 'string' ? JSON.parse(h.cart_data) : h.cart_data) as Array<{ unit_price: number; quantity: number }>;
      return {
        held_sale_id: h.id,
        held_at: h.created_at,
        held_by: { id: h.cashier_id, name: h.cashier_name },
        customer: { id: h.customer_id, name: h.customer_name },
        item_count: items.length,
        estimated_total: items.reduce((s, i) => s + i.unit_price * i.quantity, 0),
        notes: h.notes,
      };
    }),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function recallHeldSale(tenantId: string, heldSaleId: string) {
  const held = await db
    .selectFrom('held_sales')
    .selectAll()
    .where('id', '=', heldSaleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!held) throw new AppError(404, 'NOT_FOUND', 'Held sale not found');

  const items = (typeof held.cart_data === 'string' ? JSON.parse(held.cart_data) : held.cart_data) as Array<{
    product_id: string; variant_id?: string; quantity: number; unit_price: number;
  }>;

  // Get current stock for each item
  const enrichedItems = await Promise.all(
    items.map(async (item) => {
      const product = await db.selectFrom('products').select(['name']).where('id', '=', item.product_id).executeTakeFirst();
      const inv = await db
        .selectFrom('inventory')
        .select('quantity')
        .where('product_id', '=', item.product_id)
        .where('tenant_id', '=', tenantId)
        .executeTakeFirst();

      return {
        product_id: item.product_id,
        product_name: product?.name ?? '',
        variant_id: item.variant_id ?? null,
        variant_name: null,
        quantity: item.quantity,
        unit_price: item.unit_price,
        current_stock: inv?.quantity ?? 0,
      };
    })
  );

  // Delete the held sale after recall
  await db.deleteFrom('held_sales').where('id', '=', heldSaleId).execute();

  return {
    held_sale_id: held.id,
    items: enrichedItems,
    customer_id: held.customer_id,
    notes: held.notes,
  };
}

export async function discardHeldSale(tenantId: string, heldSaleId: string) {
  const held = await db
    .selectFrom('held_sales')
    .select('id')
    .where('id', '=', heldSaleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!held) throw new AppError(404, 'NOT_FOUND', 'Held sale not found');

  await db.deleteFrom('held_sales').where('id', '=', heldSaleId).execute();

  return { held_sale_id: heldSaleId, message: 'Held sale discarded' };
}
