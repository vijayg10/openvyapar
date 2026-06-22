import { Router, Request, Response, NextFunction } from 'express';
import { listInventory, getLowStock, adjustStock } from '../../services/inventory.service';
import { adjustInventorySchema } from '../../validators/inventory.validators';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { branchAccess } from '../../middleware/branch-access';

const router = Router();

router.use(tenantAuth, tenantMiddleware, branchAccess);

// GET /api/inventory — manager+
router.get('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const result = await listInventory(tenantId, branchId, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      category_id: req.query.category_id as string | undefined,
      low_stock_only: req.query.low_stock_only === 'true',
      search: req.query.search as string | undefined,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/inventory/low-stock — manager+
router.get('/low-stock', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const result = await getLowStock(tenantId, branchId, page, limit);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/inventory/:productId/adjust — manager+
router.put('/:productId/adjust', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const userId = (req as any).user.userId;
    const data = adjustInventorySchema.parse(req.body);
    const result = await adjustStock(tenantId, branchId, req.params.productId as string, data, userId);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
