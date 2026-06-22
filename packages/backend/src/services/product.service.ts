import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import { sql } from 'kysely';
import type { CreateProductInput, UpdateProductInput } from '../validators/product.validators';

interface ListProductsFilters {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  category_id?: string;
  search?: string;
  active?: boolean;
}

export async function listProducts(tenantId: string, filters: ListProductsFilters) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;
  const sortField = filters.sort ?? 'created_at';
  const sortOrder = filters.order ?? 'desc';

  let query = db
    .selectFrom('products')
    .leftJoin('product_categories', 'product_categories.id', 'products.category_id')
    .select([
      'products.id',
      'products.name',
      'products.sku',
      'products.barcode',
      'products.hsn_sac_code',
      'products.selling_price',
      'products.cost_price',
      'products.tax_rate',
      'products.is_tax_inclusive',
      'products.is_active',
      'products.created_at',
      'products.updated_at',
      'product_categories.id as category_id',
      'product_categories.name as category_name',
    ])
    .where('products.tenant_id', '=', tenantId);

  // Default to active only
  const activeFilter = filters.active !== undefined ? filters.active : true;
  query = query.where('products.is_active', '=', activeFilter);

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

  // Count query
  let countQuery = db
    .selectFrom('products')
    .select(db.fn.count('id').as('total'))
    .where('tenant_id', '=', tenantId)
    .where('is_active', '=', activeFilter);

  if (filters.category_id) {
    countQuery = countQuery.where('category_id', '=', filters.category_id);
  }
  if (filters.search) {
    const searchTerm = `%${filters.search}%`;
    countQuery = countQuery.where((eb) =>
      eb.or([
        eb('name', 'ilike', searchTerm),
        eb('sku', 'ilike', searchTerm),
        eb('barcode', 'ilike', searchTerm),
      ]),
    );
  }

  // Apply sorting
  const validSortFields: Record<string, string> = {
    name: 'products.name',
    created_at: 'products.created_at',
    selling_price: 'products.selling_price',
  };
  const sortColumn = validSortFields[sortField] ?? 'products.created_at';

  const [products, countResult] = await Promise.all([
    query
      .orderBy(sql.ref(sortColumn), sortOrder)
      .limit(limit)
      .offset(offset)
      .execute(),
    countQuery.executeTakeFirst(),
  ]);

  // Get stock quantities and thumbnail for each product
  const productIds = products.map((p) => p.id);

  let stockMap = new Map<string, number>();
  let thumbnailMap = new Map<string, string>();
  let thresholdMap = new Map<string, number>();

  if (productIds.length > 0) {
    const [stocks, images, inventories] = await Promise.all([
      db
        .selectFrom('inventory')
        .select(['product_id', db.fn.sum<number>('quantity').as('total_qty')])
        .where('tenant_id', '=', tenantId)
        .where('product_id', 'in', productIds)
        .groupBy('product_id')
        .execute(),
      db
        .selectFrom('product_images')
        .select(['product_id', 'thumbnail_url', 'cdn_thumbnail_url'])
        .where('tenant_id', '=', tenantId)
        .where('product_id', 'in', productIds)
        .where('sort_order', '=', 0)
        .execute(),
      db
        .selectFrom('inventory')
        .select(['product_id', 'low_stock_threshold'])
        .where('tenant_id', '=', tenantId)
        .where('product_id', 'in', productIds)
        .where('variant_id', 'is', null)
        .execute(),
    ]);

    for (const s of stocks) {
      stockMap.set(s.product_id, Number(s.total_qty ?? 0));
    }
    for (const img of images) {
      const thumb = img.cdn_thumbnail_url ?? img.thumbnail_url;
      if (thumb) {
        thumbnailMap.set(img.product_id, thumb);
      }
    }
    for (const inv of inventories) {
      thresholdMap.set(inv.product_id, inv.low_stock_threshold);
    }
  }

  return {
    data: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      hsn_code: p.hsn_sac_code,
      selling_price: Number(p.selling_price),
      cost_price: Number(p.cost_price),
      tax_rate: Number(p.tax_rate),
      category: p.category_id
        ? { id: p.category_id, name: p.category_name }
        : null,
      stock_quantity: stockMap.get(p.id) ?? 0,
      low_stock_threshold: thresholdMap.get(p.id) ?? 10,
      is_active: p.is_active,
      thumbnail_url: thumbnailMap.get(p.id) ?? null,
      created_at: p.created_at,
      updated_at: p.updated_at,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function getProduct(tenantId: string, id: string) {
  const product = await db
    .selectFrom('products')
    .leftJoin('product_categories', 'product_categories.id', 'products.category_id')
    .select([
      'products.id',
      'products.name',
      'products.sku',
      'products.barcode',
      'products.hsn_sac_code',
      'products.selling_price',
      'products.cost_price',
      'products.tax_rate',
      'products.is_tax_inclusive',
      'products.description',
      'products.is_active',
      'products.created_at',
      'products.updated_at',
      'product_categories.id as category_id',
      'product_categories.name as category_name',
      'product_categories.parent_id as category_parent_id',
    ])
    .where('products.id', '=', id)
    .where('products.tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // Get variants with stock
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
      'inventory.quantity as stock_quantity',
    ])
    .where('product_variants.product_id', '=', id)
    .where('product_variants.tenant_id', '=', tenantId)
    .execute();

  // Get images
  const images = await db
    .selectFrom('product_images')
    .select(['id', 'url', 'thumbnail_url', 'cdn_url', 'cdn_thumbnail_url', 'storage_type', 'sort_order'])
    .where('product_id', '=', id)
    .where('tenant_id', '=', tenantId)
    .orderBy('sort_order', 'asc')
    .execute();

  // Get total stock
  const stockResult = await db
    .selectFrom('inventory')
    .select(db.fn.sum<number>('quantity').as('total_qty'))
    .where('product_id', '=', id)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  // Get low_stock_threshold from base inventory
  const baseInventory = await db
    .selectFrom('inventory')
    .select('low_stock_threshold')
    .where('product_id', '=', id)
    .where('tenant_id', '=', tenantId)
    .where('variant_id', 'is', null)
    .executeTakeFirst();

  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    hsn_code: product.hsn_sac_code,
    selling_price: Number(product.selling_price),
    cost_price: Number(product.cost_price),
    tax_rate: Number(product.tax_rate),
    tax_inclusive: product.is_tax_inclusive,
    description: product.description,
    low_stock_threshold: baseInventory?.low_stock_threshold ?? 10,
    is_active: product.is_active,
    category: product.category_id
      ? {
          id: product.category_id,
          name: product.category_name,
          parent_id: product.category_parent_id,
        }
      : null,
    variants: variants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      barcode: v.barcode,
      selling_price: v.selling_price ? Number(v.selling_price) : null,
      cost_price: v.cost_price ? Number(v.cost_price) : null,
      stock_quantity: Number(v.stock_quantity ?? 0),
      is_active: v.is_active,
    })),
    images: images.map((img) => ({
      id: img.id,
      url: img.cdn_url ?? img.url,
      thumbnail_url: img.cdn_thumbnail_url ?? img.thumbnail_url,
      is_primary: img.sort_order === 0,
      sort_order: img.sort_order,
      storage_type: img.storage_type,
    })),
    stock_quantity: Number(stockResult?.total_qty ?? 0),
    created_at: product.created_at,
    updated_at: product.updated_at,
  };
}

export async function createProduct(tenantId: string, data: CreateProductInput) {
  // Check SKU uniqueness
  const existingSku = await db
    .selectFrom('products')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('sku', '=', data.sku)
    .executeTakeFirst();

  if (existingSku) {
    throw new AppError(409, 'CONFLICT', 'SKU already exists for this tenant');
  }

  // Check barcode uniqueness if provided
  if (data.barcode) {
    const existingBarcode = await db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('barcode', '=', data.barcode)
      .executeTakeFirst();

    if (existingBarcode) {
      throw new AppError(409, 'CONFLICT', 'Barcode already exists for this tenant');
    }
  }

  // Check variant SKU uniqueness
  if (data.variants && data.variants.length > 0) {
    const variantSkus = data.variants.map((v) => v.sku);
    const existingVariantSkus = await db
      .selectFrom('product_variants')
      .select('sku')
      .where('tenant_id', '=', tenantId)
      .where('sku', 'in', variantSkus)
      .execute();

    if (existingVariantSkus.length > 0) {
      throw new AppError(409, 'CONFLICT', `Variant SKU already exists: ${existingVariantSkus[0].sku}`);
    }
  }

  // Create product
  const product = await db
    .insertInto('products')
    .values({
      tenant_id: tenantId,
      name: data.name,
      sku: data.sku,
      barcode: data.barcode ?? null,
      hsn_sac_code: data.hsn_code,
      selling_price: String(data.selling_price),
      cost_price: String(data.cost_price),
      tax_rate: String(data.tax_rate),
      is_tax_inclusive: data.tax_inclusive ?? false,
      category_id: data.category_id ?? null,
      description: data.description ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  // Create base inventory record for all active branches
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
          product_id: product.id,
          branch_id: branch.id,
          variant_id: null,
          quantity: 0,
          low_stock_threshold: data.low_stock_threshold,
        })),
      )
      .execute();
  }

  // Create variants and their inventory records
  const createdVariants: Array<{
    id: string;
    name: string;
    sku: string | null;
    barcode: string | null;
    selling_price: string | null;
    cost_price: string | null;
  }> = [];

  if (data.variants && data.variants.length > 0) {
    for (const variant of data.variants) {
      const createdVariant = await db
        .insertInto('product_variants')
        .values({
          product_id: product.id,
          tenant_id: tenantId,
          name: variant.name,
          sku: variant.sku,
          barcode: variant.barcode ?? null,
          selling_price: String(variant.selling_price),
          cost_price: String(variant.cost_price),
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      if (branches.length > 0) {
        await db
          .insertInto('inventory')
          .values(
            branches.map((branch) => ({
              tenant_id: tenantId,
              product_id: product.id,
              branch_id: branch.id,
              variant_id: createdVariant.id,
              quantity: variant.initial_stock ?? 0,
              low_stock_threshold: data.low_stock_threshold,
            })),
          )
          .execute();
      }

      createdVariants.push({
        id: createdVariant.id,
        name: createdVariant.name,
        sku: createdVariant.sku,
        barcode: createdVariant.barcode,
        selling_price: createdVariant.selling_price,
        cost_price: createdVariant.cost_price,
      });
    }
  }

  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    hsn_code: product.hsn_sac_code,
    selling_price: Number(product.selling_price),
    cost_price: Number(product.cost_price),
    tax_rate: Number(product.tax_rate),
    tax_inclusive: product.is_tax_inclusive,
    category_id: product.category_id,
    low_stock_threshold: data.low_stock_threshold,
    description: product.description,
    is_active: product.is_active,
    variants: createdVariants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      barcode: v.barcode,
      selling_price: v.selling_price ? Number(v.selling_price) : null,
      cost_price: v.cost_price ? Number(v.cost_price) : null,
    })),
    created_at: product.created_at,
  };
}

export async function updateProduct(tenantId: string, id: string, data: UpdateProductInput) {
  const product = await db
    .selectFrom('products')
    .selectAll()
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  // Check SKU uniqueness if changing
  if (data.sku && data.sku !== product.sku) {
    const existingSku = await db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('sku', '=', data.sku)
      .where('id', '!=', id)
      .executeTakeFirst();

    if (existingSku) {
      throw new AppError(409, 'CONFLICT', 'SKU already in use');
    }
  }

  // Check barcode uniqueness if changing
  if (data.barcode && data.barcode !== product.barcode) {
    const existingBarcode = await db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('barcode', '=', data.barcode)
      .where('id', '!=', id)
      .executeTakeFirst();

    if (existingBarcode) {
      throw new AppError(409, 'CONFLICT', 'Barcode already in use');
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) updates.name = data.name;
  if (data.sku !== undefined) updates.sku = data.sku;
  if (data.barcode !== undefined) updates.barcode = data.barcode;
  if (data.hsn_code !== undefined) updates.hsn_sac_code = data.hsn_code;
  if (data.selling_price !== undefined) updates.selling_price = String(data.selling_price);
  if (data.cost_price !== undefined) updates.cost_price = String(data.cost_price);
  if (data.tax_rate !== undefined) updates.tax_rate = String(data.tax_rate);
  if (data.tax_inclusive !== undefined) updates.is_tax_inclusive = data.tax_inclusive;
  if (data.category_id !== undefined) updates.category_id = data.category_id;
  if (data.description !== undefined) updates.description = data.description;
  if (data.is_active !== undefined) updates.is_active = data.is_active;

  // Update low_stock_threshold in inventory if provided
  if (data.low_stock_threshold !== undefined) {
    await db
      .updateTable('inventory')
      .set({ low_stock_threshold: data.low_stock_threshold })
      .where('product_id', '=', id)
      .where('tenant_id', '=', tenantId)
      .execute();
  }

  const updated = await db
    .updateTable('products')
    .set(updates)
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: updated.id,
    name: updated.name,
    sku: updated.sku,
    updated_at: updated.updated_at,
  };
}

export async function deleteProduct(tenantId: string, id: string) {
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  await db
    .updateTable('products')
    .set({ is_active: false, updated_at: new Date() })
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .execute();

  return { id, message: 'Product deactivated successfully' };
}

export async function searchProducts(tenantId: string, q: string, limit: number) {
  // Try exact barcode match first
  const barcodeResult = await db
    .selectFrom('products')
    .selectAll()
    .where('tenant_id', '=', tenantId)
    .where('is_active', '=', true)
    .where('barcode', '=', q)
    .executeTakeFirst();

  // Also check variant barcodes
  const variantBarcodeResult = await db
    .selectFrom('product_variants')
    .select('product_id')
    .where('tenant_id', '=', tenantId)
    .where('is_active', '=', true)
    .where('barcode', '=', q)
    .executeTakeFirst();

  let productIds: string[] = [];

  if (barcodeResult) {
    productIds = [barcodeResult.id];
  } else if (variantBarcodeResult) {
    productIds = [variantBarcodeResult.product_id];
  } else {
    // Try exact SKU match
    const skuResult = await db
      .selectFrom('products')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('is_active', '=', true)
      .where('sku', '=', q)
      .executeTakeFirst();

    if (skuResult) {
      productIds = [skuResult.id];
    } else {
      // Name prefix search (ILIKE)
      const nameResults = await db
        .selectFrom('products')
        .select('id')
        .where('tenant_id', '=', tenantId)
        .where('is_active', '=', true)
        .where('name', 'ilike', `${q}%`)
        .limit(limit)
        .execute();

      productIds = nameResults.map((r) => r.id);
    }
  }

  if (productIds.length === 0) {
    return [];
  }

  // Fetch full product data with stock and variants
  const products = await db
    .selectFrom('products')
    .select([
      'id',
      'name',
      'sku',
      'barcode',
      'selling_price',
      'tax_rate',
      'is_tax_inclusive',
    ])
    .where('id', 'in', productIds)
    .where('tenant_id', '=', tenantId)
    .limit(limit)
    .execute();

  // Get stock quantities
  const stocks = await db
    .selectFrom('inventory')
    .select(['product_id', db.fn.sum<number>('quantity').as('total_qty')])
    .where('tenant_id', '=', tenantId)
    .where('product_id', 'in', productIds)
    .groupBy('product_id')
    .execute();

  const stockMap = new Map<string, number>();
  for (const s of stocks) {
    stockMap.set(s.product_id, Number(s.total_qty ?? 0));
  }

  // Get thumbnails
  const thumbnails = await db
    .selectFrom('product_images')
    .select(['product_id', 'thumbnail_url', 'cdn_thumbnail_url'])
    .where('tenant_id', '=', tenantId)
    .where('product_id', 'in', productIds)
    .where('sort_order', '=', 0)
    .execute();

  const thumbMap = new Map<string, string | null>();
  for (const t of thumbnails) {
    thumbMap.set(t.product_id, t.cdn_thumbnail_url ?? t.thumbnail_url);
  }

  // Get variants with stock
  const variants = await db
    .selectFrom('product_variants')
    .leftJoin('inventory', (join) =>
      join
        .onRef('inventory.variant_id', '=', 'product_variants.id')
        .on('inventory.tenant_id', '=', tenantId),
    )
    .select([
      'product_variants.id',
      'product_variants.product_id',
      'product_variants.name',
      'product_variants.selling_price',
      'inventory.quantity as stock_quantity',
    ])
    .where('product_variants.tenant_id', '=', tenantId)
    .where('product_variants.product_id', 'in', productIds)
    .where('product_variants.is_active', '=', true)
    .execute();

  const variantMap = new Map<string, typeof variants>();
  for (const v of variants) {
    const existing = variantMap.get(v.product_id) ?? [];
    existing.push(v);
    variantMap.set(v.product_id, existing);
  }

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode,
    selling_price: Number(p.selling_price),
    tax_rate: Number(p.tax_rate),
    tax_inclusive: p.is_tax_inclusive,
    stock_quantity: stockMap.get(p.id) ?? 0,
    thumbnail_url: thumbMap.get(p.id) ?? null,
    variants: (variantMap.get(p.id) ?? []).map((v) => ({
      id: v.id,
      name: v.name,
      selling_price: v.selling_price ? Number(v.selling_price) : null,
      stock_quantity: Number(v.stock_quantity ?? 0),
    })),
  }));
}
