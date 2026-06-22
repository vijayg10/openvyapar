import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import adminAuthRoutes from './routes/admin/auth.routes';
import adminTenantRoutes from './routes/admin/tenants.routes';
import adminUserRoutes from './routes/admin/users.routes';
import adminReportRoutes from './routes/admin/reports.routes';

const app = express();

app.use(cors({ origin: env.ADMIN_CORS_ORIGIN, credentials: true }));
app.use(express.json());

app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/tenants', adminTenantRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/reports', adminReportRoutes);

// Error handler (must be last)
app.use(errorHandler);

export default app;
