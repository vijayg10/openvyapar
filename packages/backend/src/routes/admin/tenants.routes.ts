import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { adminAuth } from '../../middleware/auth';
import {
  listTenants,
  createTenant,
  getTenantById,
  updateTenant,
} from '../../services/admin-tenant.service';

const router = Router();

router.use(adminAuth);

const createTenantSchema = z.object({
  business_name: z.string().min(1, 'Business name is required'),
  gstin: z.string().nullable().optional(),
  state_code: z.string().min(1, 'State code is required'),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  owner: z.object({
    name: z.string().min(1, 'Owner name is required'),
    email: z.string().email('Valid owner email is required'),
    phone: z.string().min(1, 'Owner phone is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  }),
});

const updateTenantSchema = z.object({
  business_name: z.string().min(1).optional(),
  gstin: z.string().nullable().optional(),
  state_code: z.string().min(1).optional(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  subscription_status: z.enum(['active', 'suspended']).optional(),
  suspension_reason: z.string().optional(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await listTenants({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      status: req.query.status as string | undefined,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createTenantSchema.parse(req.body);
    const result = await createTenant(data);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await getTenantById(req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateTenantSchema.parse(req.body);
    const result = await updateTenant(req.params.id as string, data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
