import { adjustStock } from '../../src/services/inventory.service';

// Mock env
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

// Mock database
const mockExecuteTakeFirst = jest.fn();
const mockExecuteTakeFirstOrThrow = jest.fn();
const mockExecute = jest.fn();

const createChainMock = () => {
  const chain: any = {};
  const methods = [
    'selectFrom', 'insertInto', 'updateTable',
    'select', 'selectAll',
    'where', 'values', 'set',
    'returningAll',
  ];
  for (const method of methods) {
    chain[method] = jest.fn().mockReturnValue(chain);
  }
  chain.executeTakeFirst = mockExecuteTakeFirst;
  chain.executeTakeFirstOrThrow = mockExecuteTakeFirstOrThrow;
  chain.execute = mockExecute;
  return chain;
};

const chainMock = createChainMock();

jest.mock('../../src/config/database', () => ({
  db: {
    selectFrom: jest.fn().mockImplementation(() => chainMock),
    insertInto: jest.fn().mockImplementation(() => chainMock),
    updateTable: jest.fn().mockImplementation(() => chainMock),
  },
}));

import { db } from '../../src/config/database';

describe('Inventory Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset all chain mock return values
    for (const method of Object.keys(chainMock)) {
      if (typeof chainMock[method]?.mockReturnValue === 'function') {
        chainMock[method].mockReturnValue(chainMock);
      }
    }
    mockExecuteTakeFirst.mockResolvedValue(null);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({});
    mockExecute.mockResolvedValue([]);
  });

  describe('adjustStock', () => {
    it('should create an inventory_adjustment record with correct previous/new quantities', async () => {
      const tenantId = 'tenant-1';
      const productId = 'product-1';
      const userId = 'user-1';
      const data = { new_quantity: 50, reason: 'stocktake correction' };

      // Product exists
      // Call 1: selectFrom('products') -> product found
      // Call 2: selectFrom('inventory') -> inventory record found
      // Call 3: updateTable('inventory') -> update
      // Call 4: insertInto('inventory_adjustments') -> adjustment record
      // Call 5: selectFrom('tenant_users') -> adjuster name

      let selectCallCount = 0;
      mockExecuteTakeFirst.mockImplementation(() => {
        selectCallCount++;
        if (selectCallCount === 1) {
          // Product found
          return Promise.resolve({ id: productId });
        }
        if (selectCallCount === 2) {
          // Inventory record found
          return Promise.resolve({
            id: 'inv-1',
            tenant_id: tenantId,
            product_id: productId,
            variant_id: null,
            quantity: 20,
            low_stock_threshold: 10,
          });
        }
        if (selectCallCount === 3) {
          // Adjuster user
          return Promise.resolve({ id: userId, name: 'Test User' });
        }
        return Promise.resolve(null);
      });

      mockExecute.mockResolvedValue([]);

      const adjustmentCreatedAt = new Date();
      mockExecuteTakeFirstOrThrow.mockResolvedValue({
        id: 'adj-1',
        tenant_id: tenantId,
        inventory_id: 'inv-1',
        adjusted_by: userId,
        previous_quantity: 20,
        new_quantity: 50,
        reason: 'stocktake correction',
        created_at: adjustmentCreatedAt,
      });

      const result = await adjustStock(tenantId, productId, data, userId);

      expect(result.previous_quantity).toBe(20);
      expect(result.new_quantity).toBe(50);
      expect(result.delta).toBe(30);
      expect(result.reason).toBe('stocktake correction');
      expect(result.adjusted_by.id).toBe(userId);
      expect(result.adjusted_by.name).toBe('Test User');
      expect(result.product_id).toBe(productId);
      expect(result.variant_id).toBeNull();

      // Verify insertInto was called for inventory_adjustments
      expect(db.insertInto).toHaveBeenCalledWith('inventory_adjustments');

      // Verify updateTable was called for inventory
      expect(db.updateTable).toHaveBeenCalledWith('inventory');
    });

    it('should throw if product not found', async () => {
      const tenantId = 'tenant-1';
      const productId = 'nonexistent';
      const userId = 'user-1';
      const data = { new_quantity: 10, reason: 'test' };

      // Product not found
      mockExecuteTakeFirst.mockResolvedValue(null);

      await expect(adjustStock(tenantId, productId, data, userId)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Product not found',
      });
    });

    it('should throw if variant not found', async () => {
      const tenantId = 'tenant-1';
      const productId = 'product-1';
      const userId = 'user-1';
      const data = { variant_id: 'nonexistent-variant', new_quantity: 10, reason: 'test' };

      let selectCallCount = 0;
      mockExecuteTakeFirst.mockImplementation(() => {
        selectCallCount++;
        if (selectCallCount === 1) {
          // Product found
          return Promise.resolve({ id: productId });
        }
        // Variant not found
        return Promise.resolve(null);
      });

      await expect(adjustStock(tenantId, productId, data, userId)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Variant not found',
      });
    });
  });
});
