import { Router, Request, Response, NextFunction } from 'express';
import { listUsers, createUser, updateUser, deactivateUser } from '../../services/tenant-user.service';
import { createUserSchema, updateUserSchema } from '../../validators/auth.validators';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import { db } from '../../config/database';

const SUPPORTED_LANGUAGES = ['en', 'hi', 'ta', 'te', 'kn', 'mr', 'bn', 'gu'] as const;

const router = Router();

router.use(tenantAuth, tenantMiddleware);

router.get('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const result = await listUsers(tenantId, {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      role: req.query.role as string | undefined,
      active: req.query.active !== undefined ? req.query.active === 'true' : undefined,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const data = createUserSchema.parse(req.body);
    const result = await createUser(tenantId, data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const currentUserId = (req as any).user.userId;
    const data = updateUserSchema.parse(req.body);
    const result = await updateUser(tenantId, req.params.id as string, currentUserId, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /users/me/language - get effective language (user pref > tenant default > 'en')
router.get('/me/language', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const userId = (req as any).user.userId;

    const user = await db
      .selectFrom('tenant_users')
      .select('language_preference')
      .where('id', '=', userId)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirstOrThrow();

    if (user.language_preference) {
      return res.json({ success: true, data: { language: user.language_preference, source: 'user' } });
    }

    const tenant = await db
      .selectFrom('tenants')
      .select('settings')
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    const tenantLang = settings.language as string | undefined;

    if (tenantLang && SUPPORTED_LANGUAGES.includes(tenantLang as any)) {
      return res.json({ success: true, data: { language: tenantLang, source: 'tenant' } });
    }

    res.json({ success: true, data: { language: 'en', source: 'default' } });
  } catch (err) {
    next(err);
  }
});

// PUT /users/me/language - update language_preference
router.put('/me/language', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const userId = (req as any).user.userId;
    const { language } = req.body;

    if (!language || !SUPPORTED_LANGUAGES.includes(language)) {
      return res.status(400).json({
        success: false,
        error: `Invalid language. Supported: ${SUPPORTED_LANGUAGES.join(', ')}`,
      });
    }

    await db
      .updateTable('tenant_users')
      .set({ language_preference: language, updated_at: new Date() })
      .where('id', '=', userId)
      .where('tenant_id', '=', tenantId)
      .execute();

    res.json({ success: true, data: { language } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const currentUserId = (req as any).user.userId;
    const result = await deactivateUser(tenantId, req.params.id as string, currentUserId);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
