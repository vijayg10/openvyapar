import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { branchAccess } from '../../middleware/branch-access';
import { createSaleSchema, holdSaleSchema } from '../../validators/sale.validators';
import { createRefundSchema } from '../../validators/refund.validators';
import { createSale, listSales, getSaleById } from '../../services/sale.service';
import { processRefund } from '../../services/refund.service';
import { holdSale, listHeldSales, recallHeldSale, discardHeldSale } from '../../services/held-sale.service';
import { getOpenShift } from '../../services/shift.service';
import { db } from '../../config/database';
import { AppError } from '../../middleware/error-handler';

const router = Router();

router.use(tenantAuth, tenantMiddleware, branchAccess);

router.post('/', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;

    // Check open shift
    const shift = await getOpenShift(tenantId, user.userId);
    if (!shift) {
      throw new AppError(422, 'NO_OPEN_SHIFT', 'Cashier must open a shift before creating sales');
    }

    const input = createSaleSchema.parse(req.body);

    // Get tenant settings
    const tenant = await db.selectFrom('tenants').select('settings').where('id', '=', tenantId).executeTakeFirstOrThrow();
    const settings = (tenant.settings ?? {}) as Record<string, unknown>;

    const result = await createSale(tenantId, user.userId, shift.id, branchId, input, settings);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireRole('manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const result = await listSales(tenantId, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      cashier_id: req.query.cashier_id as string | undefined,
      customer_id: req.query.customer_id as string | undefined,
      branch_id: branchId,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.get('/held', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const result = await listHeldSales(
      tenantId,
      branchId,
      req.query.page ? Number(req.query.page) : undefined,
      req.query.limit ? Number(req.query.limit) : undefined
    );
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await getSaleById(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/hold', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const data = holdSaleSchema.parse(req.body);
    const result = await holdSale(tenantId, user.userId, branchId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/held/:id/recall', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await recallHeldSale(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.delete('/held/:id', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await discardHeldSale(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/sales/:id/refund — cashier+
router.post('/:id/refund', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const tenantId = (req as any).tenantId;
    const data = createRefundSchema.parse(req.body);
    const result = await processRefund(tenantId, req.params.id as string, data, user.userId);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
