import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

interface CreateBranchInput {
  code: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  state_code?: string | null;
  manager_id?: string | null;
}

interface UpdateBranchInput {
  name?: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  state_code?: string | null;
}

export async function createBranch(tenantId: string, input: CreateBranchInput) {
  // Check for duplicate branch code within tenant
  const existing = await db
    .selectFrom('branches')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('code', '=', input.code)
    .executeTakeFirst();

  if (existing) {
    throw new AppError(409, 'DUPLICATE_BRANCH_CODE', `Branch code '${input.code}' already exists`);
  }

  // If manager_id provided, verify the user exists and has manager role
  if (input.manager_id) {
    const manager = await db
      .selectFrom('tenant_users')
      .select(['id', 'role'])
      .where('id', '=', input.manager_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!manager) {
      throw new AppError(404, 'NOT_FOUND', 'Manager user not found');
    }

    if (manager.role !== 'manager' && manager.role !== 'owner') {
      throw new AppError(400, 'INVALID_ROLE', 'Assigned user must have a manager or owner role');
    }
  }

  const branch = await db
    .insertInto('branches')
    .values({
      tenant_id: tenantId,
      code: input.code,
      name: input.name,
      address: input.address ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      state_code: input.state_code ?? null,
      manager_id: input.manager_id ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return branch;
}

export async function listBranches(tenantId: string, isActive?: boolean) {
  let query = db
    .selectFrom('branches')
    .leftJoin('tenant_users', (join) =>
      join
        .onRef('tenant_users.id', '=', 'branches.manager_id')
        .on('tenant_users.tenant_id', '=', tenantId),
    )
    .select([
      'branches.id',
      'branches.tenant_id',
      'branches.code',
      'branches.name',
      'branches.address',
      'branches.phone',
      'branches.email',
      'branches.state_code',
      'branches.manager_id',
      'tenant_users.name as manager_name',
      'branches.is_active',
      'branches.created_at',
      'branches.updated_at',
    ])
    .where('branches.tenant_id', '=', tenantId);

  if (isActive !== undefined) {
    query = query.where('branches.is_active', '=', isActive);
  }

  const branches = await query.orderBy('branches.name', 'asc').execute();

  return branches;
}

export async function getBranchById(tenantId: string, branchId: string) {
  const branch = await db
    .selectFrom('branches')
    .leftJoin('tenant_users', (join) =>
      join
        .onRef('tenant_users.id', '=', 'branches.manager_id')
        .on('tenant_users.tenant_id', '=', tenantId),
    )
    .select([
      'branches.id',
      'branches.tenant_id',
      'branches.code',
      'branches.name',
      'branches.address',
      'branches.phone',
      'branches.email',
      'branches.state_code',
      'branches.manager_id',
      'tenant_users.name as manager_name',
      'branches.is_active',
      'branches.created_at',
      'branches.updated_at',
    ])
    .where('branches.tenant_id', '=', tenantId)
    .where('branches.id', '=', branchId)
    .executeTakeFirst();

  if (!branch) {
    throw new AppError(404, 'NOT_FOUND', 'Branch not found');
  }

  return branch;
}

export async function updateBranch(tenantId: string, branchId: string, input: UpdateBranchInput) {
  // Verify branch exists
  const existing = await db
    .selectFrom('branches')
    .select('id')
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Branch not found');
  }

  const updated = await db
    .updateTable('branches')
    .set({
      ...input,
      updated_at: new Date(),
    })
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return updated;
}

export async function assignManager(tenantId: string, branchId: string, managerId: string) {
  // Verify branch exists
  const branch = await db
    .selectFrom('branches')
    .select('id')
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!branch) {
    throw new AppError(404, 'NOT_FOUND', 'Branch not found');
  }

  // Verify the user exists and has manager role
  const manager = await db
    .selectFrom('tenant_users')
    .select(['id', 'role'])
    .where('id', '=', managerId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!manager) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (manager.role !== 'manager' && manager.role !== 'owner') {
    throw new AppError(400, 'INVALID_ROLE', 'Assigned user must have a manager or owner role');
  }

  const updated = await db
    .updateTable('branches')
    .set({
      manager_id: managerId,
      updated_at: new Date(),
    })
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return updated;
}

export async function deactivateBranch(tenantId: string, branchId: string) {
  // Verify branch exists
  const branch = await db
    .selectFrom('branches')
    .select(['id', 'is_active'])
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!branch) {
    throw new AppError(404, 'NOT_FOUND', 'Branch not found');
  }

  if (!branch.is_active) {
    throw new AppError(400, 'ALREADY_INACTIVE', 'Branch is already inactive');
  }

  // Check for open shifts at this branch
  const openShift = await db
    .selectFrom('shifts')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('branch_id', '=', branchId)
    .where('status', '=', 'open')
    .executeTakeFirst();

  if (openShift) {
    throw new AppError(
      400,
      'OPEN_SHIFTS_EXIST',
      'Cannot deactivate branch with open shifts. Close all shifts first.',
    );
  }

  const updated = await db
    .updateTable('branches')
    .set({
      is_active: false,
      updated_at: new Date(),
    })
    .where('id', '=', branchId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return updated;
}
