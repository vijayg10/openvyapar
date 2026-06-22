import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

export async function listConflicts(
  tenantId: string,
  branchId?: string,
  status?: string
) {
  let query = db
    .selectFrom('sync_conflicts')
    .selectAll()
    .where('tenant_id', '=', tenantId);

  if (branchId && branchId !== 'all') {
    query = query.where('branch_id', '=', branchId);
  }

  if (status) {
    query = query.where('resolution_status', '=', status);
  }

  const conflicts = await query
    .orderBy('created_at', 'desc')
    .execute();

  return { data: conflicts };
}

export async function resolveConflict(
  tenantId: string,
  conflictId: string,
  userId: string,
  status: 'resolved' | 'dismissed',
  notes?: string
) {
  const conflict = await db
    .selectFrom('sync_conflicts')
    .selectAll()
    .where('id', '=', conflictId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!conflict) {
    throw new AppError(404, 'NOT_FOUND', 'Sync conflict not found');
  }

  if (conflict.resolution_status !== 'pending') {
    throw new AppError(422, 'ALREADY_RESOLVED', 'This conflict has already been resolved or dismissed');
  }

  const updatedDetails = notes
    ? { ...(conflict.details as Record<string, unknown> ?? {}), resolution_notes: notes }
    : conflict.details;

  const updated = await db
    .updateTable('sync_conflicts')
    .set({
      resolution_status: status,
      resolved_by: userId,
      resolved_at: new Date(),
      details: JSON.stringify(updatedDetails),
    })
    .where('id', '=', conflictId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return updated;
}

export async function dismissConflict(
  tenantId: string,
  conflictId: string,
  userId: string
) {
  return resolveConflict(tenantId, conflictId, userId, 'dismissed');
}
