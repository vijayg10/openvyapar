import { db } from '../config/database';
import { sql } from 'kysely';
import { hashPassword } from './auth.service';
import { AppError } from '../middleware/error-handler';

export async function listTenants(filters: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db.selectFrom('tenants').selectAll('tenants');

  if (filters.search) {
    const searchPattern = `%${filters.search}%`;
    query = query.where((eb) =>
      eb.or([
        eb('business_name', 'ilike', searchPattern),
        eb('gstin', 'ilike', searchPattern),
      ])
    );
  }

  if (filters.status) {
    query = query.where('subscription_status', '=', filters.status);
  }

  // Build count query with same filters
  let countQuery = db
    .selectFrom('tenants')
    .select(db.fn.count('id').as('total'));

  if (filters.search) {
    const searchPattern = `%${filters.search}%`;
    countQuery = countQuery.where((eb) =>
      eb.or([
        eb('business_name', 'ilike', searchPattern),
        eb('gstin', 'ilike', searchPattern),
      ])
    );
  }

  if (filters.status) {
    countQuery = countQuery.where('subscription_status', '=', filters.status);
  }

  const [tenants, countResult] = await Promise.all([
    query.orderBy('created_at', 'desc').limit(limit).offset(offset).execute(),
    countQuery.executeTakeFirst(),
  ]);

  // Fetch owner info and sales stats for each tenant
  const tenantIds = tenants.map((t) => t.id);

  const [owners, salesStats, branchCounts] = await Promise.all([
    tenantIds.length > 0
      ? db
          .selectFrom('tenant_users')
          .select(['id', 'name', 'phone', 'tenant_id'])
          .where('tenant_id', 'in', tenantIds)
          .where('role', '=', 'owner')
          .execute()
      : [],
    tenantIds.length > 0
      ? db
          .selectFrom('sales')
          .select([
            'tenant_id',
            db.fn.count('id').as('transaction_count'),
            sql<string>`COALESCE(SUM(total::numeric), 0)`.as('total_sales'),
          ])
          .where('tenant_id', 'in', tenantIds)
          .where('status', '=', 'completed')
          .groupBy('tenant_id')
          .execute()
      : [],
    tenantIds.length > 0
      ? db
          .selectFrom('branches')
          .select([
            'tenant_id',
            db.fn.count('id').as('branch_count'),
          ])
          .where('tenant_id', 'in', tenantIds)
          .groupBy('tenant_id')
          .execute()
      : [],
  ]);

  const ownerMap = new Map(owners.map((o) => [o.tenant_id, o]));
  const statsMap = new Map(salesStats.map((s) => [s.tenant_id, s]));
  const branchMap = new Map(branchCounts.map((b) => [b.tenant_id, Number(b.branch_count)]));

  return {
    data: tenants.map((t) => {
      const owner = ownerMap.get(t.id);
      const stats = statsMap.get(t.id);
      return {
        id: t.id,
        business_name: t.business_name,
        gstin: t.gstin,
        state_code: t.state_code,
        address: t.address,
        phone: t.phone,
        email: t.email,
        subscription_status: t.subscription_status,
        branch_count: branchMap.get(t.id) ?? 0,
        created_at: t.created_at,
        owner: owner ? { id: owner.id, name: owner.name, phone: owner.phone } : null,
        stats: {
          transaction_count: Number(stats?.transaction_count ?? 0),
          total_sales: stats?.total_sales ?? '0',
        },
      };
    }),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function createTenant(data: {
  business_name: string;
  gstin?: string | null;
  state_code: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  owner: {
    name: string;
    email: string;
    phone: string;
    password: string;
  };
}) {
  const passwordHash = await hashPassword(data.owner.password);

  // Use a transaction to create tenant and owner atomically
  const result = await db.transaction().execute(async (trx) => {
    const tenant = await trx
      .insertInto('tenants')
      .values({
        business_name: data.business_name,
        gstin: data.gstin ?? null,
        state_code: data.state_code,
        address: data.address ?? null,
        phone: data.phone ?? null,
        email: data.email ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const owner = await trx
      .insertInto('tenant_users')
      .values({
        tenant_id: tenant.id,
        name: data.owner.name,
        phone: data.owner.phone,
        password_hash: passwordHash,
        role: 'owner',
      })
      .returning(['id', 'name', 'phone', 'role', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    return { tenant, owner };
  });

  return {
    id: result.tenant.id,
    business_name: result.tenant.business_name,
    gstin: result.tenant.gstin,
    state_code: result.tenant.state_code,
    address: result.tenant.address,
    subscription_status: result.tenant.subscription_status,
    created_at: result.tenant.created_at,
    owner: {
      id: result.owner.id,
      name: result.owner.name,
      phone: result.owner.phone,
    },
  };
}

export async function getTenantById(id: string) {
  const tenant = await db
    .selectFrom('tenants')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();

  if (!tenant) {
    throw new AppError(404, 'NOT_FOUND', 'Tenant not found');
  }

  const [users, salesStats] = await Promise.all([
    db
      .selectFrom('tenant_users')
      .select(['id', 'name', 'phone', 'role', 'is_active', 'created_at'])
      .where('tenant_id', '=', id)
      .orderBy('created_at', 'asc')
      .execute(),
    db
      .selectFrom('sales')
      .select([
        db.fn.count('id').as('transaction_count'),
        sql<string>`COALESCE(SUM(total::numeric), 0)`.as('total_sales'),
      ])
      .where('tenant_id', '=', id)
      .where('status', '=', 'completed')
      .executeTakeFirst(),
  ]);

  return {
    ...tenant,
    users,
    stats: {
      transaction_count: Number(salesStats?.transaction_count ?? 0),
      total_sales: salesStats?.total_sales ?? '0',
      user_count: users.length,
    },
  };
}

export async function updateTenant(
  id: string,
  data: {
    business_name?: string;
    gstin?: string | null;
    state_code?: string;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    subscription_status?: string;
    suspension_reason?: string;
  }
) {
  const tenant = await db
    .selectFrom('tenants')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();

  if (!tenant) {
    throw new AppError(404, 'NOT_FOUND', 'Tenant not found');
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };

  if (data.business_name !== undefined) updates.business_name = data.business_name;
  if (data.gstin !== undefined) updates.gstin = data.gstin;
  if (data.state_code !== undefined) updates.state_code = data.state_code;
  if (data.address !== undefined) updates.address = data.address;
  if (data.phone !== undefined) updates.phone = data.phone;
  if (data.email !== undefined) updates.email = data.email;
  if (data.subscription_status !== undefined) {
    updates.subscription_status = data.subscription_status;
  }

  const updated = await db
    .updateTable('tenants')
    .set(updates)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: updated.id,
    business_name: updated.business_name,
    gstin: updated.gstin,
    state_code: updated.state_code,
    address: updated.address,
    phone: updated.phone,
    email: updated.email,
    subscription_status: updated.subscription_status,
    updated_at: updated.updated_at,
  };
}
