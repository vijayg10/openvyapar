import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { db } from '../../config/database';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// GET /api/events — manager+
router.get('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = Math.min(req.query.limit ? Number(req.query.limit) : 20, 100);
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('tenant_events')
      .leftJoin('tenant_users', 'tenant_users.id', 'tenant_events.actor_id')
      .select([
        'tenant_events.id',
        'tenant_events.action',
        'tenant_events.target_type',
        'tenant_events.target_id',
        'tenant_events.details',
        'tenant_events.created_at',
        'tenant_events.actor_id',
        'tenant_users.name as actor_name',
      ])
      .where('tenant_events.tenant_id', '=', tenantId);

    let countQuery = db
      .selectFrom('tenant_events')
      .select(db.fn.count('id').as('total'))
      .where('tenant_id', '=', tenantId);

    // Filter by action
    if (req.query.action) {
      query = query.where('tenant_events.action', '=', req.query.action as string);
      countQuery = countQuery.where('action', '=', req.query.action as string);
    }

    // Filter by target_type
    if (req.query.target_type) {
      query = query.where('tenant_events.target_type', '=', req.query.target_type as string);
      countQuery = countQuery.where('target_type', '=', req.query.target_type as string);
    }

    // Filter by date range
    if (req.query.from) {
      const fromDate = new Date(req.query.from as string);
      query = query.where('tenant_events.created_at', '>=', fromDate);
      countQuery = countQuery.where('created_at', '>=', fromDate);
    }
    if (req.query.to) {
      const toDate = new Date((req.query.to as string) + 'T23:59:59.999Z');
      query = query.where('tenant_events.created_at', '<=', toDate);
      countQuery = countQuery.where('created_at', '<=', toDate);
    }

    const [events, countResult] = await Promise.all([
      query.orderBy('tenant_events.created_at', 'desc').limit(limit).offset(offset).execute(),
      countQuery.executeTakeFirst(),
    ]);

    res.json({
      success: true,
      data: events.map((e) => ({
        id: e.id,
        action: e.action,
        target_type: e.target_type,
        target_id: e.target_id,
        details: e.details,
        actor: { id: e.actor_id, name: e.actor_name },
        created_at: e.created_at,
      })),
      meta: { page, limit, total: Number(countResult?.total ?? 0) },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
