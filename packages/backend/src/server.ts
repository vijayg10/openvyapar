import tenantApp from './tenant-app';
import adminApp from './admin-app';
import { env } from './config/env';

// Prevent process crash on unhandled errors
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

tenantApp.listen(env.PORT, () => {
  console.warn(`Tenant API running on port ${env.PORT}`);
});

adminApp.listen(env.ADMIN_PORT, () => {
  console.warn(`Admin API running on port ${env.ADMIN_PORT}`);
});
