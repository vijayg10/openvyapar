import { Request, Response, NextFunction } from 'express';
import { db } from '../config/database';

interface AuditOptions {
  action: string;
  targetType: string;
  /** Extract target ID from the request. Defaults to req.params.id. */
  getTargetId?: (req: Request) => string | null;
  /** Extract additional details to store in the details jsonb column. */
  getDetails?: (req: Request) => unknown;
}

/**
 * Factory that returns Express middleware to log an audit event after
 * the response has been sent successfully (status < 400).
 *
 * For tenant-scoped routes the event is written to `tenant_events`.
 * For admin routes (no tenantId on req) it is written to `admin_events`.
 */
export function audit(options: AuditOptions) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Hook into the response finish event so we only log successful operations
    res.on('finish', async () => {
      if (res.statusCode >= 400) return;

      const user = (req as any).user;
      if (!user) return;

      const targetId = options.getTargetId
        ? options.getTargetId(req)
        : (req.params.id as string | undefined) ?? null;

      const details = options.getDetails ? options.getDetails(req) : null;

      try {
        const tenantId = (req as any).tenantId as string | undefined;

        if (tenantId) {
          await db
            .insertInto('tenant_events')
            .values({
              tenant_id: tenantId,
              actor_id: user.userId,
              action: options.action,
              target_type: options.targetType,
              target_id: targetId,
              details: details ? JSON.stringify(details) : null,
            })
            .execute();
        } else if (user.adminId) {
          await db
            .insertInto('admin_events')
            .values({
              actor_id: user.adminId,
              action: options.action,
              target_type: options.targetType,
              target_id: targetId,
              details: details ? JSON.stringify(details) : null,
            })
            .execute();
        }
      } catch (error) {
        // Audit logging should never break the request flow
        console.error('Audit log failed:', error);
      }
    });

    next();
  };
}
