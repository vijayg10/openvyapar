import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { errorHandler } from './middleware/error-handler';
import authRoutes from './routes/tenant/auth.routes';
import usersRoutes from './routes/tenant/users.routes';
import settingsRoutes from './routes/tenant/settings.routes';
import healthRoutes from './routes/tenant/health.routes';
import metricsRoutes from './routes/tenant/metrics.routes';
import categoriesRoutes from './routes/tenant/categories.routes';
import productsRoutes from './routes/tenant/products.routes';
import inventoryRoutes from './routes/tenant/inventory.routes';
import salesRoutes from './routes/tenant/sales.routes';
import invoicesRoutes from './routes/tenant/invoices.routes';
import customersRoutes from './routes/tenant/customers.routes';
import reportsRoutes from './routes/tenant/reports.routes';
import eventsRoutes from './routes/tenant/events.routes';
import branchesRoutes from './routes/tenant/branches.routes';
import stockTransfersRoutes from './routes/tenant/stock-transfers.routes';
import syncRoutes from './routes/tenant/sync.routes';
import paymentGatewayRoutes from './routes/tenant/payment-gateway.routes';
import webhooksRoutes from './routes/tenant/webhooks.routes';
import imagesRoutes from './routes/tenant/images.routes';

const app = express();

app.use(cors({ origin: env.API_CORS_ORIGIN, credentials: true }));
app.use(express.json());

// Static files
app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

// Public routes
app.use('/api/health', healthRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Auth routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/users', usersRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/branches', branchesRoutes);
app.use('/api/stock-transfers', stockTransfersRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/payments', paymentGatewayRoutes);
app.use('/api/images', imagesRoutes);

// Webhook routes (no JWT auth - signature verified)
app.use('/webhooks', webhooksRoutes);

// Error handler (must be last)
app.use(errorHandler);

export default app;
