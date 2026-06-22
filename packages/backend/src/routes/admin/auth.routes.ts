import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { loginAdminUser } from '../../services/auth.service';
import { authRateLimiter } from '../../middleware/rate-limit';

const router = Router();

const adminLoginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

router.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = adminLoginSchema.parse(req.body);
    const result = await loginAdminUser(email, password);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
