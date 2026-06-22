import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { branchAccess } from '../../middleware/branch-access';
import { createOrderSchema, manualVerifySchema } from '../../validators/payment-gateway.validator';
import {
  createOrder,
  getVerificationStatus,
  manualVerify,
} from '../../services/payment-gateway.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware, branchAccess);

// POST /api/payments/create-order
router.post(
  '/create-order',
  requireRole('cashier', 'manager', 'owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = (req as any).tenantId;
      const input = createOrderSchema.parse(req.body);
      const result = await createOrder(tenantId, input.sale_id, input.amount);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/payments/:saleId/verification-status
router.get(
  '/:saleId/verification-status',
  requireRole('cashier', 'manager', 'owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = (req as any).tenantId;
      const result = await getVerificationStatus(tenantId, req.params.saleId as string);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/payments/:saleId/manual-verify
router.post(
  '/:saleId/manual-verify',
  requireRole('manager', 'owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = (req as any).tenantId;
      const user = (req as any).user;
      const input = manualVerifySchema.parse(req.body);
      await manualVerify(tenantId, req.params.saleId as string, input, user.userId);
      res.json({ success: true, message: 'Payment manually verified' });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
