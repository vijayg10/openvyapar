import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { createStockTransferSchema, listStockTransfersSchema } from '../../validators/stock-transfer.validator';
import {
  createTransfer,
  listTransfers,
  getTransferById,
} from '../../services/stock-transfer.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// POST /api/stock-transfers — manager+
router.post('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const userId = (req as any).user.userId;
    const data = createStockTransferSchema.parse(req.body);
    const result = await createTransfer(tenantId, userId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/stock-transfers — manager+
router.get('/', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const query = listStockTransfersSchema.parse(req.query);
    const result = await listTransfers(tenantId, query);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/stock-transfers/:id — manager+
router.get('/:id', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await getTransferById(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
