import { db } from '../config/database';
import { hashPassword } from './auth.service';
import { AppError } from '../middleware/error-handler';

export async function listUsers(tenantId: string, filters: {
  page?: number;
  limit?: number;
  role?: string;
  active?: boolean;
}) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom('tenant_users')
    .selectAll()
    .where('tenant_id', '=', tenantId);

  if (filters.role) {
    query = query.where('role', '=', filters.role);
  }
  if (filters.active !== undefined) {
    query = query.where('is_active', '=', filters.active);
  }

  const [users, countResult] = await Promise.all([
    query.orderBy('created_at', 'desc').limit(limit).offset(offset).execute(),
    db
      .selectFrom('tenant_users')
      .select(db.fn.count('id').as('total'))
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst(),
  ]);

  return {
    data: users.map((u) => ({
      id: u.id,
      name: u.name,
      phone: u.phone,
      role: u.role,
      is_active: u.is_active,
      assigned_branch_id: u.assigned_branch_id,
      created_at: u.created_at,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function createUser(
  tenantId: string,
  data: { name: string; phone: string; password: string; role: string; assigned_branch_id?: string | null }
) {
  const existing = await db
    .selectFrom('tenant_users')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('phone', '=', data.phone)
    .executeTakeFirst();

  if (existing) {
    throw new AppError(409, 'CONFLICT', 'Phone number already registered');
  }

  const passwordHash = await hashPassword(data.password);

  const user = await db
    .insertInto('tenant_users')
    .values({
      tenant_id: tenantId,
      name: data.name,
      phone: data.phone,
      password_hash: passwordHash,
      role: data.role,
      assigned_branch_id: data.assigned_branch_id ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    role: user.role,
    is_active: user.is_active,
    assigned_branch_id: user.assigned_branch_id,
    created_at: user.created_at,
  };
}

export async function updateUser(
  tenantId: string,
  userId: string,
  currentUserId: string,
  data: { name?: string; phone?: string; password?: string; role?: string; is_active?: boolean; assigned_branch_id?: string | null }
) {
  if (data.is_active === false && userId === currentUserId) {
    throw new AppError(422, 'UNPROCESSABLE', 'Cannot deactivate your own account');
  }

  const user = await db
    .selectFrom('tenant_users')
    .selectAll()
    .where('id', '=', userId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (data.phone && data.phone !== user.phone) {
    const phoneTaken = await db
      .selectFrom('tenant_users')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('phone', '=', data.phone)
      .where('id', '!=', userId)
      .executeTakeFirst();

    if (phoneTaken) {
      throw new AppError(409, 'CONFLICT', 'Phone number already in use');
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };
  if (data.name) updates.name = data.name;
  if (data.phone) updates.phone = data.phone;
  if (data.role) updates.role = data.role;
  if (data.is_active !== undefined) updates.is_active = data.is_active;
  if (data.assigned_branch_id !== undefined) updates.assigned_branch_id = data.assigned_branch_id;
  if (data.password) updates.password_hash = await hashPassword(data.password);

  const updated = await db
    .updateTable('tenant_users')
    .set(updates)
    .where('id', '=', userId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: updated.id,
    name: updated.name,
    phone: updated.phone,
    role: updated.role,
    is_active: updated.is_active,
    assigned_branch_id: updated.assigned_branch_id,
    updated_at: updated.updated_at,
  };
}

export async function deactivateUser(tenantId: string, userId: string, currentUserId: string) {
  if (userId === currentUserId) {
    throw new AppError(422, 'UNPROCESSABLE', 'Cannot deactivate your own account');
  }

  const user = await db
    .selectFrom('tenant_users')
    .select('id')
    .where('id', '=', userId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  await db
    .updateTable('tenant_users')
    .set({ is_active: false, updated_at: new Date() })
    .where('id', '=', userId)
    .execute();

  return { id: userId, message: 'User deactivated successfully' };
}
