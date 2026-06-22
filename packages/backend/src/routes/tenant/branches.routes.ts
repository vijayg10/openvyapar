import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { createBranchSchema, updateBranchSchema, assignManagerSchema } from '../../validators/branch.validator';
import {
  createBranch,
  listBranches,
  getBranchById,
  updateBranch,
  assignManager,
  deactivateBranch,
} from '../../services/branch.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// POST /api/branches — owner only
router.post('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = createBranchSchema.parse(req.body);
    const result = await createBranch(tenantId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/branches — owner only
router.get('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const isActive = req.query.is_active !== undefined
      ? req.query.is_active === 'true'
      : undefined;
    const result = await listBranches(tenantId, isActive);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/branches/:id — manager+ (manager/owner via role hierarchy)
router.get('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await getBranchById(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/branches/:id — owner only
router.put('/:id', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = updateBranchSchema.parse(req.body);
    const result = await updateBranch(tenantId, req.params.id as string, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/branches/:id/assign-manager — owner only
router.put('/:id/assign-manager', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = assignManagerSchema.parse(req.body);
    const result = await assignManager(tenantId, req.params.id as string, data.manager_id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/branches/:id/deactivate — owner only
router.put('/:id/deactivate', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await deactivateBranch(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
