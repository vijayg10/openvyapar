import { hashPassword, verifyPassword, generateTenantToken, verifyTenantToken, generateAdminToken, verifyAdminToken } from '../../src/services/auth.service';

// Mock env for testing
jest.mock('../../src/config/env', () => ({
  env: {
    JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-characters-long-for-testing',
    JWT_EXPIRES_IN: '1h',
    ADMIN_JWT_SECRET: 'test-admin-jwt-secret-that-is-at-least-32-chars-long-for-admin',
    ADMIN_JWT_EXPIRES_IN: '1h',
    DATABASE_URL: 'postgresql://localhost:5432/test',
    DB_SSL: false,
    PORT: 4000,
    ADMIN_PORT: 5001,
    NODE_ENV: 'test',
    API_CORS_ORIGIN: 'http://localhost:5173',
    ADMIN_CORS_ORIGIN: 'http://localhost:3001',
    UPLOAD_DIR: './uploads',
    MAX_FILE_SIZE: 10485760,
    DEFAULT_GST_STATE_CODE: '29',
  },
}));

jest.mock('../../src/config/database', () => ({
  db: {},
}));

describe('Auth Service', () => {
  describe('Password Hashing', () => {
    it('should hash and verify a password correctly', async () => {
      const password = 'testPassword123';
      const hash = await hashPassword(password);

      expect(hash).not.toBe(password);
      expect(hash.startsWith('$2a$') || hash.startsWith('$2b$')).toBe(true);

      const isValid = await verifyPassword(password, hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const hash = await hashPassword('correctPassword');
      const isValid = await verifyPassword('wrongPassword', hash);
      expect(isValid).toBe(false);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'samePassword';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('JWT Generation - Tenant', () => {
    it('should generate a valid tenant JWT token', () => {
      const payload = {
        userId: 'user-123',
        tenantId: 'tenant-456',
        role: 'cashier',
        name: 'Test User',
      };

      const { token, expiresAt } = generateTenantToken(payload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
      expect(expiresAt).toBeDefined();
      expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it('should verify a valid tenant token', () => {
      const payload = {
        userId: 'user-123',
        tenantId: 'tenant-456',
        role: 'owner',
        name: 'Owner',
      };

      const { token } = generateTenantToken(payload);
      const decoded = verifyTenantToken(token) as any;

      expect(decoded.userId).toBe('user-123');
      expect(decoded.tenantId).toBe('tenant-456');
      expect(decoded.role).toBe('owner');
    });

    it('should reject a tenant token verified with admin secret', () => {
      const { token } = generateTenantToken({
        userId: 'user-123',
        tenantId: 'tenant-456',
        role: 'cashier',
        name: 'Test',
      });

      expect(() => verifyAdminToken(token)).toThrow();
    });
  });

  describe('JWT Generation - Admin', () => {
    it('should generate a valid admin JWT token', () => {
      const payload = {
        adminId: 'admin-789',
        role: 'admin',
        name: 'Admin User',
      };

      const { token, expiresAt } = generateAdminToken(payload);

      expect(token).toBeDefined();
      expect(expiresAt).toBeDefined();
    });

    it('should verify a valid admin token', () => {
      const payload = {
        adminId: 'admin-789',
        role: 'admin',
        name: 'Admin',
      };

      const { token } = generateAdminToken(payload);
      const decoded = verifyAdminToken(token) as any;

      expect(decoded.adminId).toBe('admin-789');
      expect(decoded.role).toBe('admin');
    });

    it('should reject an admin token verified with tenant secret', () => {
      const { token } = generateAdminToken({
        adminId: 'admin-789',
        role: 'admin',
        name: 'Admin',
      });

      expect(() => verifyTenantToken(token)).toThrow();
    });
  });
});
