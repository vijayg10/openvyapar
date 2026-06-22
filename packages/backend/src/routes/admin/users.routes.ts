import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { adminAuth } from '../../middleware/auth';
import { db } from '../../config/database';
import { hashPassword } from '../../services/auth.service';
import { AppError } from '../../middleware/error-handler';

const router = Router();

router.use(adminAuth);

const createAdminSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['admin', 'sales', 'support']),
});

const updateAdminSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  role: z.enum(['admin', 'sales', 'support']).optional(),
  is_active: z.boolean().optional(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = Math.min(req.query.limit ? Number(req.query.limit) : 20, 100);
    const offset = (page - 1) * limit;

    const [users, countResult] = await Promise.all([
      db
        .selectFrom('admin_users')
        .select(['id', 'name', 'email', 'role', 'is_active', 'created_at'])
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      db
        .selectFrom('admin_users')
        .select(db.fn.count('id').as('total'))
        .executeTakeFirst(),
    ]);

    res.json({
      success: true,
      data: users,
      meta: { page, limit, total: Number(countResult?.total ?? 0) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createAdminSchema.parse(req.body);

    const existing = await db
      .selectFrom('admin_users')
      .select('id')
      .where('email', '=', data.email)
      .executeTakeFirst();

    if (existing) {
      throw new AppError(409, 'CONFLICT', 'Email already registered');
    }

    const passwordHash = await hashPassword(data.password);

    const user = await db
      .insertInto('admin_users')
      .values({
        name: data.name,
        email: data.email,
        password_hash: passwordHash,
        role: data.role,
      })
      .returning(['id', 'name', 'email', 'role', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    res.status(201).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateAdminSchema.parse(req.body);
    const adminId = req.params.id;

    const admin = await db
      .selectFrom('admin_users')
      .selectAll()
      .where('id', '=', adminId)
      .executeTakeFirst();

    if (!admin) {
      throw new AppError(404, 'NOT_FOUND', 'Admin user not found');
    }

    if (data.email && data.email !== admin.email) {
      const emailTaken = await db
        .selectFrom('admin_users')
        .select('id')
        .where('email', '=', data.email)
        .where('id', '!=', adminId)
        .executeTakeFirst();

      if (emailTaken) {
        throw new AppError(409, 'CONFLICT', 'Email already in use');
      }
    }

    const updates: Record<string, unknown> = { updated_at: new Date() };
    if (data.name) updates.name = data.name;
    if (data.email) updates.email = data.email;
    if (data.role) updates.role = data.role;
    if (data.is_active !== undefined) updates.is_active = data.is_active;
    if (data.password) updates.password_hash = await hashPassword(data.password);

    const updated = await db
      .updateTable('admin_users')
      .set(updates)
      .where('id', '=', adminId)
      .returning(['id', 'name', 'email', 'role', 'is_active', 'updated_at'])
      .executeTakeFirstOrThrow();

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
