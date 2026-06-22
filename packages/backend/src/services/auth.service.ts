import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { db } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/error-handler';

const SALT_ROUNDS = 10;

function parseExpiry(val: string): number {
  const match = val.match(/^(\d+)(h|m|s|d)?$/);
  if (!match) return 86400;
  const num = parseInt(match[1], 10);
  switch (match[2]) {
    case 'h': return num * 3600;
    case 'm': return num * 60;
    case 'd': return num * 86400;
    case 's': default: return num;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateTenantToken(payload: {
  userId: string;
  tenantId: string;
  role: string;
  name: string;
  branchId?: string;
}): { token: string; expiresAt: string } {
  const opts: SignOptions = { expiresIn: parseExpiry(env.JWT_EXPIRES_IN) };
  const token = jwt.sign(payload, env.JWT_SECRET, opts);
  const decoded = jwt.decode(token) as { exp: number };
  return {
    token,
    expiresAt: new Date(decoded.exp * 1000).toISOString(),
  };
}

export function generateAdminToken(payload: {
  adminId: string;
  role: string;
  name: string;
}): { token: string; expiresAt: string } {
  const adminOpts: SignOptions = { expiresIn: parseExpiry(env.ADMIN_JWT_EXPIRES_IN) };
  const token = jwt.sign(payload, env.ADMIN_JWT_SECRET, adminOpts);
  const decoded = jwt.decode(token) as { exp: number };
  return {
    token,
    expiresAt: new Date(decoded.exp * 1000).toISOString(),
  };
}

export function verifyTenantToken(token: string) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function verifyAdminToken(token: string) {
  return jwt.verify(token, env.ADMIN_JWT_SECRET);
}

export async function loginTenantUser(phone: string, password: string) {
  const user = await db
    .selectFrom('tenant_users')
    .innerJoin('tenants', 'tenants.id', 'tenant_users.tenant_id')
    .select([
      'tenant_users.id',
      'tenant_users.name',
      'tenant_users.phone',
      'tenant_users.role',
      'tenant_users.password_hash',
      'tenant_users.is_active',
      'tenant_users.tenant_id',
      'tenant_users.assigned_branch_id',
      'tenants.business_name as tenant_name',
      'tenants.gstin as tenant_gstin',
      'tenants.state_code as tenant_state_code',
    ])
    .where('tenant_users.phone', '=', phone)
    .executeTakeFirst();

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid phone number or password');
  }

  if (!user.is_active) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'User account has been deactivated');
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid phone number or password');
  }

  const { token, expiresAt } = generateTenantToken({
    userId: user.id,
    tenantId: user.tenant_id,
    role: user.role,
    name: user.name,
    branchId: user.assigned_branch_id ?? undefined,
  });

  return {
    token,
    expires_at: expiresAt,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      tenant_id: user.tenant_id,
      assigned_branch_id: user.assigned_branch_id,
    },
    tenant: {
      id: user.tenant_id,
      name: user.tenant_name,
      gstin: user.tenant_gstin,
      state_code: user.tenant_state_code,
    },
  };
}

export async function loginAdminUser(email: string, password: string) {
  const admin = await db
    .selectFrom('admin_users')
    .selectAll()
    .where('email', '=', email)
    .executeTakeFirst();

  if (!admin) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!admin.is_active) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Admin account has been deactivated');
  }

  const valid = await verifyPassword(password, admin.password_hash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const { token, expiresAt } = generateAdminToken({
    adminId: admin.id,
    role: admin.role,
    name: admin.name,
  });

  return {
    token,
    expires_at: expiresAt,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
  };
}
