import { Router, Request, Response, NextFunction } from 'express';
import { adminAuth } from '../../middleware/auth';
import { db } from '../../config/database';
import { sql } from 'kysely';

const router = Router();

router.use(adminAuth);

router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [tenantStats, transactionStats, topTenants] = await Promise.all([
      // Tenant counts by status
      db
        .selectFrom('tenants')
        .select([
          db.fn.count('id').as('total'),
          sql<number>`COUNT(*) FILTER (WHERE subscription_status = 'active')`.as('active'),
          sql<number>`COUNT(*) FILTER (WHERE subscription_status = 'suspended')`.as('suspended'),
        ])
        .executeTakeFirst(),

      // Total transactions and sales value
      db
        .selectFrom('sales')
        .select([
          db.fn.count('id').as('total_transactions'),
          sql<string>`COALESCE(SUM(total::numeric), 0)`.as('total_sales'),
        ])
        .where('status', '=', 'completed')
        .executeTakeFirst(),

      // Top tenants by sales
      db
        .selectFrom('sales')
        .innerJoin('tenants', 'tenants.id', 'sales.tenant_id')
        .select([
          'tenants.id',
          'tenants.business_name',
          db.fn.count('sales.id').as('transaction_count'),
          sql<string>`COALESCE(SUM(sales.total::numeric), 0)`.as('total_sales'),
        ])
        .where('sales.status', '=', 'completed')
        .groupBy(['tenants.id', 'tenants.business_name'])
        .orderBy(sql`SUM(sales.total::numeric)`, 'desc')
        .limit(10)
        .execute(),
    ]);

    res.json({
      success: true,
      data: {
        tenants: {
          total: Number(tenantStats?.total ?? 0),
          active: Number(tenantStats?.active ?? 0),
          suspended: Number(tenantStats?.suspended ?? 0),
        },
        transactions: {
          total: Number(transactionStats?.total_transactions ?? 0),
          total_sales: transactionStats?.total_sales ?? '0',
        },
        top_tenants: topTenants.map((t) => ({
          id: t.id,
          business_name: t.business_name,
          transaction_count: Number(t.transaction_count),
          total_sales: t.total_sales,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
