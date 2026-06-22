import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

interface CreateVariantData {
  name: string;
  sku: string;
  barcode?: string;
  selling_price: number;
  cost_price: number;
  initial_stock?: number;
}

interface UpdateVariantData {
  name?: string;
  sku?: string;
  barcode?: string | null;
  selling_price?: number;
  cost_price?: number;
  is_active?: boolean;
}

export async function listVariants(tenantId: string, productId: string) {
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  const variants = await db
    .selectFrom('product_variants')
    .leftJoin('inventory', (join) =>
      join
        .onRef('inventory.variant_id', '=', 'product_variants.id')
        .on('inventory.tenant_id', '=', tenantId),
    )
    .select([
      'product_variants.id',
      'product_variants.name',
      'product_variants.sku',
      'product_variants.barcode',
      'product_variants.selling_price',
      'product_variants.cost_price',
      'product_variants.is_active',
      'product_variants.created_at',
      'inventory.quantity as stock_quantity',
    ])
    .where('product_variants.product_id', '=', productId)
    .where('product_variants.tenant_id', '=', tenantId)
    .orderBy('product_variants.created_at', 'asc')
    .execute();

  return variants.map((v) => ({
    id: v.id,
    name: v.name,
    sku: v.sku,
    barcode: v.barcode,
    selling_price: v.selling_price ? Number(v.selling_price) : null,
    cost_price: v.cost_price ? Number(v.cost_price) : null,
    is_active: v.is_active,
    stock_quantity: Number(v.stock_quantity ?? 0),
    created_at: v.created_at,
  }));
}

export async function createVariant(
  tenantId: string,
  productId: string,
  data: CreateVariantData,
) {
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // Check SKU uniqueness
  const existingSku = await db
    .selectFrom('product_variants')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('sku', '=', data.sku)
    .executeTakeFirst();

  if (existingSku) {
    throw new AppError(409, 'CONFLICT', 'Variant SKU already exists');
  }

  // Check barcode uniqueness if provided
  if (data.barcode) {
    const existingBarcode = await db
      .selectFrom('product_variants')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('barcode', '=', data.barcode)
      .executeTakeFirst();

    if (existingBarcode) {
      throw new AppError(409, 'CONFLICT', 'Variant barcode already exists');
    }
  }

  const variant = await db
    .insertInto('product_variants')
    .values({
      product_id: productId,
      tenant_id: tenantId,
      name: data.name,
      sku: data.sku,
      barcode: data.barcode ?? null,
      selling_price: String(data.selling_price),
      cost_price: String(data.cost_price),
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  // Create inventory records for the variant across all active branches
  const branches = await db
    .selectFrom('branches')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('is_active', '=', true)
    .execute();

  if (branches.length > 0) {
    await db
      .insertInto('inventory')
      .values(
        branches.map((branch) => ({
          tenant_id: tenantId,
          product_id: productId,
          branch_id: branch.id,
          variant_id: variant.id,
          quantity: data.initial_stock ?? 0,
          low_stock_threshold: 10,
        })),
      )
      .execute();
  }

  return {
    id: variant.id,
    name: variant.name,
    sku: variant.sku,
    barcode: variant.barcode,
    selling_price: Number(variant.selling_price),
    cost_price: Number(variant.cost_price),
    is_active: variant.is_active,
    stock_quantity: data.initial_stock ?? 0,
    created_at: variant.created_at,
  };
}

export async function updateVariant(
  tenantId: string,
  productId: string,
  variantId: string,
  data: UpdateVariantData,
) {
  const variant = await db
    .selectFrom('product_variants')
    .selectAll()
    .where('id', '=', variantId)
    .where('product_id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!variant) {
    throw new AppError(404, 'NOT_FOUND', 'Variant not found');
  }

  // Check SKU uniqueness if changing
  if (data.sku && data.sku !== variant.sku) {
    const existingSku = await db
      .selectFrom('product_variants')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('sku', '=', data.sku)
      .where('id', '!=', variantId)
      .executeTakeFirst();

    if (existingSku) {
      throw new AppError(409, 'CONFLICT', 'Variant SKU already in use');
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) updates.name = data.name;
  if (data.sku !== undefined) updates.sku = data.sku;
  if (data.barcode !== undefined) updates.barcode = data.barcode;
  if (data.selling_price !== undefined) updates.selling_price = String(data.selling_price);
  if (data.cost_price !== undefined) updates.cost_price = String(data.cost_price);
  if (data.is_active !== undefined) updates.is_active = data.is_active;

  const updated = await db
    .updateTable('product_variants')
    .set(updates)
    .where('id', '=', variantId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: updated.id,
    name: updated.name,
    sku: updated.sku,
    barcode: updated.barcode,
    selling_price: updated.selling_price ? Number(updated.selling_price) : null,
    cost_price: updated.cost_price ? Number(updated.cost_price) : null,
    is_active: updated.is_active,
    updated_at: updated.updated_at,
  };
}

export async function deleteVariant(
  tenantId: string,
  productId: string,
  variantId: string,
) {
  const variant = await db
    .selectFrom('product_variants')
    .select('id')
    .where('id', '=', variantId)
    .where('product_id', '=', productId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!variant) {
    throw new AppError(404, 'NOT_FOUND', 'Variant not found');
  }

  // Soft delete
  await db
    .updateTable('product_variants')
    .set({ is_active: false, updated_at: new Date() })
    .where('id', '=', variantId)
    .where('tenant_id', '=', tenantId)
    .execute();

  return { id: variantId, message: 'Variant deactivated successfully' };
}
