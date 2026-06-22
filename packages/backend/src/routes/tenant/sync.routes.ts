import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { branchAccess } from '../../middleware/branch-access';
import {
  catalogQuerySchema,
  syncTransactionsSchema,
  conflictResolutionSchema,
} from '../../validators/sync.validator';
import { getCatalog, processOfflineTransactions } from '../../services/sync.service';
import { listConflicts, resolveConflict } from '../../services/sync-conflict.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware, branchAccess);

// GET /api/sync/catalog — any authenticated user
router.get('/catalog', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const query = catalogQuerySchema.parse(req.query);
    const result = await getCatalog(tenantId, query.branch_id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/sync/transactions — cashier+
router.post('/transactions', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const userId = (req as any).user.userId;
    const data = syncTransactionsSchema.parse(req.body);
    const result = await processOfflineTransactions(tenantId, userId, data.terminal_id, data.transactions);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/sync/conflicts — manager+
router.get('/conflicts', requireRole('manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const status = req.query.resolution_status as string | undefined;
    const result = await listConflicts(tenantId, branchId, status);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/sync/conflicts/:id — manager+
router.put('/conflicts/:id', requireRole('manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const userId = (req as any).user.userId;
    const data = conflictResolutionSchema.parse(req.body);
    const result = await resolveConflict(tenantId, req.params.id as string, userId, data.resolution_status, data.notes);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
