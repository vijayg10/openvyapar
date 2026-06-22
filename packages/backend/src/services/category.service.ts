import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import type { CreateCategoryInput, UpdateCategoryInput } from '../validators/category.validators';

interface CategoryNode {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  product_count: number;
  children: CategoryNode[];
}

export async function listCategories(tenantId: string): Promise<CategoryNode[]> {
  const categories = await db
    .selectFrom('product_categories')
    .select(['id', 'name', 'parent_id', 'sort_order'])
    .where('tenant_id', '=', tenantId)
    .orderBy('sort_order', 'asc')
    .orderBy('name', 'asc')
    .execute();

  // Count products per category
  const productCounts = await db
    .selectFrom('products')
    .select(['category_id', db.fn.count('id').as('count')])
    .where('tenant_id', '=', tenantId)
    .where('is_active', '=', true)
    .groupBy('category_id')
    .execute();

  const countMap = new Map<string, number>();
  for (const row of productCounts) {
    if (row.category_id) {
      countMap.set(row.category_id, Number(row.count));
    }
  }

  // Build tree
  const nodeMap = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];

  for (const cat of categories) {
    nodeMap.set(cat.id, {
      id: cat.id,
      name: cat.name,
      parent_id: cat.parent_id,
      sort_order: cat.sort_order,
      product_count: countMap.get(cat.id) ?? 0,
      children: [],
    });
  }

  for (const node of nodeMap.values()) {
    if (node.parent_id && nodeMap.has(node.parent_id)) {
      nodeMap.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export async function createCategory(tenantId: string, data: CreateCategoryInput) {
  // Check parent exists if provided
  if (data.parent_id) {
    const parent = await db
      .selectFrom('product_categories')
      .select('id')
      .where('id', '=', data.parent_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!parent) {
      throw new AppError(404, 'NOT_FOUND', 'Parent category not found');
    }
  }

  // Check name uniqueness at level
  let uniqueQuery = db
    .selectFrom('product_categories')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('name', '=', data.name);

  if (data.parent_id) {
    uniqueQuery = uniqueQuery.where('parent_id', '=', data.parent_id);
  } else {
    uniqueQuery = uniqueQuery.where('parent_id', 'is', null);
  }

  const existing = await uniqueQuery.executeTakeFirst();
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'Category name already exists at this level');
  }

  const category = await db
    .insertInto('product_categories')
    .values({
      tenant_id: tenantId,
      name: data.name,
      parent_id: data.parent_id ?? null,
      sort_order: data.sort_order,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: category.id,
    name: category.name,
    parent_id: category.parent_id,
    sort_order: category.sort_order,
    created_at: category.created_at,
  };
}

export async function updateCategory(tenantId: string, id: string, data: UpdateCategoryInput) {
  // Prevent self-parent
  if (data.parent_id === id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Cannot set a category as its own parent');
  }

  const category = await db
    .selectFrom('product_categories')
    .selectAll()
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!category) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }

  // Check name uniqueness at level if name or parent changed
  if (data.name || data.parent_id !== undefined) {
    const nameToCheck = data.name ?? category.name;
    const parentToCheck = data.parent_id !== undefined ? data.parent_id : category.parent_id;

    let uniqueQuery = db
      .selectFrom('product_categories')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('name', '=', nameToCheck)
      .where('id', '!=', id);

    if (parentToCheck) {
      uniqueQuery = uniqueQuery.where('parent_id', '=', parentToCheck);
    } else {
      uniqueQuery = uniqueQuery.where('parent_id', 'is', null);
    }

    const existing = await uniqueQuery.executeTakeFirst();
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'Category name already exists at this level');
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) updates.name = data.name;
  if (data.parent_id !== undefined) updates.parent_id = data.parent_id;
  if (data.sort_order !== undefined) updates.sort_order = data.sort_order;

  const updated = await db
    .updateTable('product_categories')
    .set(updates)
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: updated.id,
    name: updated.name,
    parent_id: updated.parent_id,
    sort_order: updated.sort_order,
    updated_at: updated.updated_at,
  };
}

export async function deleteCategory(tenantId: string, id: string) {
  const category = await db
    .selectFrom('product_categories')
    .select('id')
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!category) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }

  // Check for subcategories
  const children = await db
    .selectFrom('product_categories')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('parent_id', '=', id)
    .executeTakeFirst();

  if (children) {
    throw new AppError(422, 'UNPROCESSABLE', 'Category has subcategories — delete children first');
  }

  // Check for products
  const products = await db
    .selectFrom('products')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('category_id', '=', id)
    .where('is_active', '=', true)
    .executeTakeFirst();

  if (products) {
    throw new AppError(422, 'UNPROCESSABLE', 'Category has products assigned — reassign first');
  }

  await db
    .deleteFrom('product_categories')
    .where('id', '=', id)
    .where('tenant_id', '=', tenantId)
    .execute();

  return { id, message: 'Category deleted successfully' };
}
