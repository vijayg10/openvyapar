import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { createCustomerSchema, updateCustomerSchema } from '../../validators/customer.validators';
import { listCustomers, getCustomer, createCustomer, updateCustomer } from '../../services/customer.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// GET /api/customers — cashier+
router.get('/', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await listCustomers(tenantId, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// POST /api/customers — cashier+
router.post('/', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = createCustomerSchema.parse(req.body);
    const result = await createCustomer(tenantId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/customers/:id — cashier+
router.get('/:id', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await getCustomer(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// PUT /api/customers/:id — cashier+
router.put('/:id', requireRole('cashier'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = updateCustomerSchema.parse(req.body);
    const result = await updateCustomer(tenantId, req.params.id as string, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
