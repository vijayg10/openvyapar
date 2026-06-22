import { Router, Request, Response, NextFunction } from 'express';
import { listCategories, createCategory, updateCategory, deleteCategory } from '../../services/category.service';
import { createCategorySchema, updateCategorySchema } from '../../validators/category.validators';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// GET /api/categories — cashier+
router.get('/', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = await listCategories(tenantId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// POST /api/categories — manager+
router.post('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = createCategorySchema.parse(req.body);
    const result = await createCategory(tenantId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/categories/:id — manager+
router.put('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = updateCategorySchema.parse(req.body);
    const result = await updateCategory(tenantId, req.params.id as string, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/categories/:id — manager+
router.delete('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await deleteCategory(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
