import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { uploadUrlSchema, confirmUploadSchema } from '../../validators/cloud-storage.validator';
import { generatePresignedUploadUrl, confirmUpload } from '../../services/cloud-storage.service';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

// POST /api/images/upload-url — manager+, generate presigned URL
router.post('/upload-url', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = uploadUrlSchema.parse(req.body);
    const result = await generatePresignedUploadUrl(
      tenantId,
      data.product_id,
      data.file_name,
      data.content_type,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/images/confirm-upload — manager+, process and save
router.post('/confirm-upload', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = confirmUploadSchema.parse(req.body);
    const result = await confirmUpload(tenantId, data.product_id, data.storage_key);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
