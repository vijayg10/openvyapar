import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

interface TransferItem {
  product_id: string;
  variant_id?: string | null;
  quantity: number;
  reason?: string | null;
  notes?: string | null;
}

interface CreateTransferInput {
  from_branch_id: string;
  to_branch_id: string;
  items: TransferItem[];
}

interface ListTransferFilters {
  page?: number;
  limit?: number;
  branch_id?: string;
  product_id?: string;
  from_date?: string;
  to_date?: string;
}

export async function createTransfer(tenantId: string, userId: string, input: CreateTransferInput) {
  const { from_branch_id, to_branch_id, items } = input;

  if (from_branch_id === to_branch_id) {
    throw new AppError(400, 'SAME_BRANCH', 'Source and destination branches must be different');
  }

  // Verify both branches exist and are active
  const [sourceBranch, destBranch] = await Promise.all([
    db
      .selectFrom('branches')
      .select(['id', 'name', 'is_active'])
      .where('id', '=', from_branch_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst(),
    db
      .selectFrom('branches')
      .select(['id', 'name', 'is_active'])
      .where('id', '=', to_branch_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst(),
  ]);

  if (!sourceBranch) {
    throw new AppError(404, 'NOT_FOUND', 'Source branch not found');
  }
  if (!destBranch) {
    throw new AppError(404, 'NOT_FOUND', 'Destination branch not found');
  }
  if (!sourceBranch.is_active) {
    throw new AppError(400, 'BRANCH_INACTIVE', 'Source branch is inactive');
  }
  if (!destBranch.is_active) {
    throw new AppError(400, 'BRANCH_INACTIVE', 'Destination branch is inactive');
  }

  const transfers = await db.transaction().execute(async (trx) => {
    const createdTransfers = [];

    for (const item of items) {
      // Verify product exists
      const product = await trx
        .selectFrom('products')
        .select('id')
        .where('id', '=', item.product_id)
        .where('tenant_id', '=', tenantId)
        .executeTakeFirst();

      if (!product) {
        throw new AppError(404, 'NOT_FOUND', `Product '${item.product_id}' not found`);
      }

      // Build inventory query for source branch
      let sourceInventoryQuery = trx
        .selectFrom('inventory')
        .selectAll()
        .where('tenant_id', '=', tenantId)
        .where('branch_id', '=', from_branch_id)
        .where('product_id', '=', item.product_id);

      if (item.variant_id) {
        sourceInventoryQuery = sourceInventoryQuery.where('variant_id', '=', item.variant_id);
      } else {
        sourceInventoryQuery = sourceInventoryQuery.where('variant_id', 'is', null);
      }

      const sourceInventory = await sourceInventoryQuery.executeTakeFirst();

      if (!sourceInventory || sourceInventory.quantity < item.quantity) {
        throw new AppError(
          400,
          'INSUFFICIENT_STOCK',
          `Insufficient stock for product '${item.product_id}' at source branch. Available: ${sourceInventory?.quantity ?? 0}, Requested: ${item.quantity}`,
        );
      }

      // Decrement source branch inventory
      await trx
        .updateTable('inventory')
        .set({
          quantity: sourceInventory.quantity - item.quantity,
          updated_at: new Date(),
        })
        .where('id', '=', sourceInventory.id)
        .execute();

      // Find or create destination branch inventory
      let destInventoryQuery = trx
        .selectFrom('inventory')
        .selectAll()
        .where('tenant_id', '=', tenantId)
        .where('branch_id', '=', to_branch_id)
        .where('product_id', '=', item.product_id);

      if (item.variant_id) {
        destInventoryQuery = destInventoryQuery.where('variant_id', '=', item.variant_id);
      } else {
        destInventoryQuery = destInventoryQuery.where('variant_id', 'is', null);
      }

      const destInventory = await destInventoryQuery.executeTakeFirst();

      if (destInventory) {
        // Increment existing destination inventory
        await trx
          .updateTable('inventory')
          .set({
            quantity: destInventory.quantity + item.quantity,
            updated_at: new Date(),
          })
          .where('id', '=', destInventory.id)
          .execute();
      } else {
        // Create new inventory record at destination
        await trx
          .insertInto('inventory')
          .values({
            tenant_id: tenantId,
            branch_id: to_branch_id,
            product_id: item.product_id,
            variant_id: item.variant_id ?? null,
            quantity: item.quantity,
          })
          .execute();
      }

      // Create stock_transfer record
      const transfer = await trx
        .insertInto('stock_transfers')
        .values({
          tenant_id: tenantId,
          from_branch_id,
          to_branch_id,
          product_id: item.product_id,
          variant_id: item.variant_id ?? null,
          quantity: item.quantity,
          transferred_by: userId,
          reason: item.reason ?? null,
          notes: item.notes ?? null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      createdTransfers.push(transfer);
    }

    return createdTransfers;
  });

  return {
    from_branch: { id: sourceBranch.id, name: sourceBranch.name },
    to_branch: { id: destBranch.id, name: destBranch.name },
    transfers,
  };
}

export async function listTransfers(tenantId: string, filters: ListTransferFilters) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom('stock_transfers')
    .innerJoin('branches as from_branch', (join) =>
      join
        .onRef('from_branch.id', '=', 'stock_transfers.from_branch_id')
        .on('from_branch.tenant_id', '=', tenantId),
    )
    .innerJoin('branches as to_branch', (join) =>
      join
        .onRef('to_branch.id', '=', 'stock_transfers.to_branch_id')
        .on('to_branch.tenant_id', '=', tenantId),
    )
    .innerJoin('products', (join) =>
      join
        .onRef('products.id', '=', 'stock_transfers.product_id')
        .on('products.tenant_id', '=', tenantId),
    )
    .innerJoin('tenant_users', (join) =>
      join
        .onRef('tenant_users.id', '=', 'stock_transfers.transferred_by')
        .on('tenant_users.tenant_id', '=', tenantId),
    )
    .select([
      'stock_transfers.id',
      'stock_transfers.from_branch_id',
      'from_branch.name as from_branch_name',
      'stock_transfers.to_branch_id',
      'to_branch.name as to_branch_name',
      'stock_transfers.product_id',
      'products.name as product_name',
      'stock_transfers.variant_id',
      'stock_transfers.quantity',
      'stock_transfers.transferred_by',
      'tenant_users.name as transferred_by_name',
      'stock_transfers.reason',
      'stock_transfers.notes',
      'stock_transfers.created_at',
    ])
    .where('stock_transfers.tenant_id', '=', tenantId);

  // Count query base
  let countQuery = db
    .selectFrom('stock_transfers')
    .select(db.fn.count('stock_transfers.id').as('total'))
    .where('stock_transfers.tenant_id', '=', tenantId);

  // Apply filters
  if (filters.branch_id) {
    query = query.where((eb) =>
      eb.or([
        eb('stock_transfers.from_branch_id', '=', filters.branch_id!),
        eb('stock_transfers.to_branch_id', '=', filters.branch_id!),
      ]),
    );
    countQuery = countQuery.where((eb) =>
      eb.or([
        eb('stock_transfers.from_branch_id', '=', filters.branch_id!),
        eb('stock_transfers.to_branch_id', '=', filters.branch_id!),
      ]),
    );
  }

  if (filters.product_id) {
    query = query.where('stock_transfers.product_id', '=', filters.product_id);
    countQuery = countQuery.where('stock_transfers.product_id', '=', filters.product_id);
  }

  if (filters.from_date) {
    query = query.where('stock_transfers.created_at', '>=', new Date(filters.from_date));
    countQuery = countQuery.where('stock_transfers.created_at', '>=', new Date(filters.from_date));
  }

  if (filters.to_date) {
    query = query.where('stock_transfers.created_at', '<=', new Date(filters.to_date));
    countQuery = countQuery.where('stock_transfers.created_at', '<=', new Date(filters.to_date));
  }

  const [items, countResult] = await Promise.all([
    query
      .orderBy('stock_transfers.created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute(),
    countQuery.executeTakeFirst(),
  ]);

  return {
    data: items,
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function getTransferById(tenantId: string, transferId: string) {
  const transfer = await db
    .selectFrom('stock_transfers')
    .innerJoin('branches as from_branch', (join) =>
      join
        .onRef('from_branch.id', '=', 'stock_transfers.from_branch_id')
        .on('from_branch.tenant_id', '=', tenantId),
    )
    .innerJoin('branches as to_branch', (join) =>
      join
        .onRef('to_branch.id', '=', 'stock_transfers.to_branch_id')
        .on('to_branch.tenant_id', '=', tenantId),
    )
    .innerJoin('products', (join) =>
      join
        .onRef('products.id', '=', 'stock_transfers.product_id')
        .on('products.tenant_id', '=', tenantId),
    )
    .leftJoin('product_variants', (join) =>
      join
        .onRef('product_variants.id', '=', 'stock_transfers.variant_id')
        .on('product_variants.tenant_id', '=', tenantId),
    )
    .innerJoin('tenant_users', (join) =>
      join
        .onRef('tenant_users.id', '=', 'stock_transfers.transferred_by')
        .on('tenant_users.tenant_id', '=', tenantId),
    )
    .select([
      'stock_transfers.id',
      'stock_transfers.from_branch_id',
      'from_branch.name as from_branch_name',
      'stock_transfers.to_branch_id',
      'to_branch.name as to_branch_name',
      'stock_transfers.product_id',
      'products.name as product_name',
      'products.sku as product_sku',
      'stock_transfers.variant_id',
      'product_variants.name as variant_name',
      'stock_transfers.quantity',
      'stock_transfers.transferred_by',
      'tenant_users.name as transferred_by_name',
      'stock_transfers.reason',
      'stock_transfers.notes',
      'stock_transfers.created_at',
    ])
    .where('stock_transfers.tenant_id', '=', tenantId)
    .where('stock_transfers.id', '=', transferId)
    .executeTakeFirst();

  if (!transfer) {
    throw new AppError(404, 'NOT_FOUND', 'Stock transfer not found');
  }

  return transfer;
}
