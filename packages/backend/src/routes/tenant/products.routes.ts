import { Router, Request, Response, NextFunction } from 'express';
import {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
} from '../../services/product.service';
import { createProductSchema, updateProductSchema, productSearchSchema } from '../../validators/product.validators';
import { upload, processProductImages } from '../../services/image.service';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// GET /api/products/search — cashier+ (must be before /:id)
router.get('/search', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const { q, limit } = productSearchSchema.parse(req.query);
    const data = await searchProducts(tenantId, q, limit);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// GET /api/products — manager+
router.get('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await listProducts(tenantId, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      sort: req.query.sort as string | undefined,
      order: req.query.order as 'asc' | 'desc' | undefined,
      category_id: req.query.category_id as string | undefined,
      search: req.query.search as string | undefined,
      active: req.query.active !== undefined ? req.query.active === 'true' : undefined,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id — cashier+
router.get('/:id', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = await getProduct(tenantId, req.params.id as string);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// POST /api/products — manager+
router.post('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = createProductSchema.parse(req.body);
    const result = await createProduct(tenantId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id — manager+
router.put('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = updateProductSchema.parse(req.body);
    const result = await updateProduct(tenantId, req.params.id as string, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id — manager+
router.delete('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await deleteProduct(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:id/images — manager+
router.post(
  '/:id/images',
  requireRole('manager'),
  upload.array('images', 10),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = (req as any).tenantId;
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'At least one image file is required',
          },
        });
      }

      const result = await processProductImages(tenantId, req.params.id as string, files);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
