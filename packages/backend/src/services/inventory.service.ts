import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import type { AdjustInventoryInput } from '../validators/inventory.validators';

interface ListInventoryFilters {
  page?: number;
  limit?: number;
  category_id?: string;
  low_stock_only?: boolean;
  search?: string;
}

export async function listInventory(tenantId: string, branchId: string, filters: ListInventoryFilters) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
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
    .select([
      'inventory.id',
      'inventory.product_id',
      'products.name as product_name',
      'products.sku',
      'inventory.variant_id',
      'product_variants.name as variant_name',
      'inventory.quantity as stock_quantity',
      'inventory.low_stock_threshold',
      'inventory.updated_at as last_updated_at',
    ])
    .where('inventory.tenant_id', '=', tenantId)
    .where('products.is_active', '=', true);

  if (branchId !== 'all') {
    query = query.where('inventory.branch_id', '=', branchId);
  }

  if (filters.category_id) {
    query = query.where('products.category_id', '=', filters.category_id);
  }

  if (filters.search) {
    const searchTerm = `%${filters.search}%`;
    query = query.where((eb) =>
      eb.or([
        eb('products.name', 'ilike', searchTerm),
        eb('products.sku', 'ilike', searchTerm),
        eb('products.barcode', 'ilike', searchTerm),
      ]),
    );
  }

  if (filters.low_stock_only) {
    query = query.whereRef('inventory.quantity', '<=', 'inventory.low_stock_threshold');
  }

  // Count query
  let countQuery = db
    .selectFrom('inventory')
    .innerJoin('products', (join) =>
      join
        .onRef('products.id', '=', 'inventory.product_id')
        .on('products.tenant_id', '=', tenantId),
    )
    .select(db.fn.count('inventory.id').as('total'))
    .where('inventory.tenant_id', '=', tenantId)
    .where('products.is_active', '=', true);

  if (branchId !== 'all') {
    countQuery = countQuery.where('inventory.branch_id', '=', branchId);
  }

  if (filters.category_id) {
    countQuery = countQuery.where('products.category_id', '=', filters.category_id);
  }
  if (filters.search) {
    const searchTerm = `%${filters.search}%`;
    countQuery = countQuery.where((eb) =>
      eb.or([
        eb('products.name', 'ilike', searchTerm),
        eb('products.sku', 'ilike', searchTerm),
        eb('products.barcode', 'ilike', searchTerm),
      ]),
    );
  }
  if (filters.low_stock_only) {
    countQuery = countQuery.whereRef('inventory.quantity', '<=', 'inventory.low_stock_threshold');
  }

  const [items, countResult] = await Promise.all([
    query
      .orderBy('products.name', 'asc')
      .limit(limit)
      .offset(offset)
      .execute(),
    countQuery.executeTakeFirst(),
  ]);

  return {
    data: items.map((item) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      sku: item.sku,
      variant_id: item.variant_id,
      variant_name: item.variant_name,
      stock_quantity: item.stock_quantity,
      low_stock_threshold: item.low_stock_threshold,
      is_low_stock: item.stock_quantity <= item.low_stock_threshold,
      last_updated_at: item.last_updated_at,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function getLowStock(tenantId: string, branchId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;

  const baseQuery = db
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
    .where('inventory.tenant_id', '=', tenantId)
    .$if(branchId !== 'all', (qb) => qb.where('inventory.branch_id', '=', branchId))
    .where('products.is_active', '=', true)
    .whereRef('inventory.quantity', '<=', 'inventory.low_stock_threshold');

  const [items, countResult] = await Promise.all([
    baseQuery
      .select([
        'inventory.product_id',
        'products.name as product_name',
        'products.sku',
        'inventory.variant_id',
        'product_variants.name as variant_name',
        'inventory.quantity as stock_quantity',
        'inventory.low_stock_threshold',
      ])
      .orderBy('inventory.quantity', 'asc')
      .limit(limit)
      .offset(offset)
      .execute(),
    db
      .selectFrom('inventory')
      .innerJoin('products', (join) =>
        join
          .onRef('products.id', '=', 'inventory.product_id')
          .on('products.tenant_id', '=', tenantId),
      )
      .select(db.fn.count('inventory.id').as('total'))
      .where('inventory.tenant_id', '=', tenantId)
      .$if(branchId !== 'all', (qb) => qb.where('inventory.branch_id', '=', branchId))
      .where('products.is_active', '=', true)
      .whereRef('inventory.quantity', '<=', 'inventory.low_stock_threshold')
      .executeTakeFirst(),
  ]);

  return {
    data: items.map((item) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      sku: item.sku,
      variant_id: item.variant_id,
      variant_name: item.variant_name,
      stock_quantity: item.stock_quantity,
      low_stock_threshold: item.low_stock_threshold,
      shortage: item.low_stock_threshold - item.stock_quantity,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function adjustStock(
  tenantId: string,
  branchId: string,
  productId: string,
  data: AdjustInventoryInput,
  userId: string,
) {
  // Verify product exists
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // If variant_id is provided, verify it exists
  if (data.variant_id) {
    const variant = await db
      .selectFrom('product_variants')
      .select('id')
      .where('id', '=', data.variant_id)
      .where('product_id', '=', productId)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!variant) {
      throw new AppError(404, 'NOT_FOUND', 'Variant not found');
    }
  }

  // Find the inventory record
  let inventoryQuery = db
    .selectFrom('inventory')
    .selectAll()
    .where('tenant_id', '=', tenantId)
    .where('branch_id', '=', branchId)
    .where('product_id', '=', productId);

  if (data.variant_id) {
    inventoryQuery = inventoryQuery.where('variant_id', '=', data.variant_id);
  } else {
    inventoryQuery = inventoryQuery.where('variant_id', 'is', null);
  }

  const inventory = await inventoryQuery.executeTakeFirst();

  if (!inventory) {
    throw new AppError(404, 'NOT_FOUND', 'Inventory record not found');
  }

  const previousQuantity = inventory.quantity;

  // Update inventory
  await db
    .updateTable('inventory')
    .set({ quantity: data.new_quantity, updated_at: new Date() })
    .where('id', '=', inventory.id)
    .execute();

  // Log the adjustment
  const adjustment = await db
    .insertInto('inventory_adjustments')
    .values({
      tenant_id: tenantId,
      branch_id: branchId,
      inventory_id: inventory.id,
      adjusted_by: userId,
      previous_quantity: previousQuantity,
      new_quantity: data.new_quantity,
      reason: data.reason,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  // Get adjuster name
  const adjuster = await db
    .selectFrom('tenant_users')
    .select(['id', 'name'])
    .where('id', '=', userId)
    .executeTakeFirst();

  return {
    product_id: productId,
    variant_id: data.variant_id ?? null,
    previous_quantity: previousQuantity,
    new_quantity: data.new_quantity,
    delta: data.new_quantity - previousQuantity,
    reason: data.reason,
    adjusted_by: {
      id: userId,
      name: adjuster?.name ?? 'Unknown',
    },
    adjusted_at: adjustment.created_at,
  };
}
