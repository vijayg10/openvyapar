import { Router, Request, Response, NextFunction } from 'express';
import { processWebhook } from '../../services/payment-gateway.service';

const router = Router();

// POST /api/webhooks/razorpay
// This route intentionally bypasses JWT auth -- signature verification is used instead.
router.post(
  '/razorpay',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signature = req.headers['x-razorpay-signature'] as string;

      if (!signature) {
        return res.status(400).json({
          success: false,
          error: { code: 'MISSING_SIGNATURE', message: 'x-razorpay-signature header is required' },
        });
      }

      const result = await processWebhook(req.body, signature);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
