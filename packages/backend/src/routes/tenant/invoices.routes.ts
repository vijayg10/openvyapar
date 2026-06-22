import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { getInvoiceData, getThermalData } from '../../services/invoice.service';
import { generateInvoicePdf } from '../../utils/pdf-generator';
import path from 'path';
import fs from 'fs';
import { env } from '../../config/env';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

router.get('/:saleId', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = await getInvoiceData(tenantId, req.params.saleId as string);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:saleId/pdf', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const saleId = req.params.saleId as string;
    const data = await getInvoiceData(tenantId, saleId);
    const pdfPath = await generateInvoicePdf(data, saleId);

    const fullPath = path.resolve(env.UPLOAD_DIR, pdfPath.replace('/uploads/', ''));
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'PDF not found' } });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="INV-${data.invoice_number.replace(/\//g, '-')}.pdf"`);
    fs.createReadStream(fullPath).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.get('/:saleId/thermal', requireRole('cashier', 'manager', 'owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = await getThermalData(tenantId, req.params.saleId as string);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
