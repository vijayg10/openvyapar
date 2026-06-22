import { Router, Request, Response, NextFunction } from 'express';
import { loginTenantUser } from '../../services/auth.service';
import { openShift, closeShift } from '../../services/shift.service';
import { loginSchema, shiftOpenSchema, shiftCloseSchema } from '../../validators/auth.validators';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { authRateLimiter } from '../../middleware/rate-limit';
import { branchAccess } from '../../middleware/branch-access';

const router = Router();

router.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phone, password } = loginSchema.parse(req.body);
    const result = await loginTenantUser(phone, password);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/shift/open',
  tenantAuth,
  requireRole('cashier', 'manager', 'owner'),
  branchAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { opening_cash } = shiftOpenSchema.parse(req.body);
      const user = (req as any).user;
      const branchId = (req as any).branchId;
      const result = await openShift(user.tenantId, user.userId, branchId, opening_cash);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/shift/close',
  tenantAuth,
  requireRole('cashier', 'manager', 'owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { closing_cash } = shiftCloseSchema.parse(req.body);
      const user = (req as any).user;
      const result = await closeShift(user.tenantId, user.userId, closing_cash);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
