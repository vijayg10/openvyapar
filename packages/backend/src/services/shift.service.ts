import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';

export async function openShift(tenantId: string, cashierId: string, branchId: string, openingCash: number) {
  const existing = await db
    .selectFrom('shifts')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('cashier_id', '=', cashierId)
    .where('branch_id', '=', branchId)
    .where('status', '=', 'open')
    .executeTakeFirst();

  if (existing) {
    throw new AppError(422, 'SHIFT_ALREADY_OPEN', 'A shift is already open for this user');
  }

  const cashier = await db
    .selectFrom('tenant_users')
    .select(['id', 'name'])
    .where('id', '=', cashierId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  const shift = await db
    .insertInto('shifts')
    .values({
      tenant_id: tenantId,
      branch_id: branchId,
      cashier_id: cashierId,
      opened_at: new Date(),
      opening_cash: String(openingCash),
      status: 'open',
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    shift_id: shift.id,
    opened_at: shift.opened_at,
    opening_cash: Number(shift.opening_cash),
    cashier: {
      id: cashierId,
      name: cashier?.name ?? '',
    },
  };
}

export async function closeShift(tenantId: string, cashierId: string, closingCash: number) {
  const shift = await db
    .selectFrom('shifts')
    .selectAll()
    .where('tenant_id', '=', tenantId)
    .where('cashier_id', '=', cashierId)
    .where('status', '=', 'open')
    .executeTakeFirst();

  if (!shift) {
    throw new AppError(422, 'NO_OPEN_SHIFT', 'No open shift found for this user');
  }

  // Calculate expected cash from payments during this shift
  const cashPayments = await db
    .selectFrom('payments')
    .innerJoin('sales', 'sales.id', 'payments.sale_id')
    .select(db.fn.sum('payments.amount').as('total'))
    .where('sales.shift_id', '=', shift.id)
    .where('sales.tenant_id', '=', tenantId)
    .where('payments.method', '=', 'cash')
    .executeTakeFirst();

  const cashRefunds = await db
    .selectFrom('refunds')
    .innerJoin('sales', 'sales.id', 'refunds.original_sale_id')
    .select(db.fn.sum('refunds.refund_amount').as('total'))
    .where('sales.shift_id', '=', shift.id)
    .where('refunds.tenant_id', '=', tenantId)
    .where('refunds.refund_method', '=', 'cash')
    .where('refunds.status', '=', 'completed')
    .executeTakeFirst();

  const totalCashIn = Number(cashPayments?.total ?? 0);
  const totalCashOut = Number(cashRefunds?.total ?? 0);
  const expectedCash = Number(shift.opening_cash) + totalCashIn - totalCashOut;
  const discrepancy = closingCash - expectedCash;

  // Get sales stats
  const salesStats = await db
    .selectFrom('sales')
    .select([
      db.fn.sum('total').as('total_sales'),
      db.fn.count('id').as('total_transactions'),
    ])
    .where('shift_id', '=', shift.id)
    .where('tenant_id', '=', tenantId)
    .where('status', '=', 'completed')
    .executeTakeFirst();

  const refundStats = await db
    .selectFrom('refunds')
    .innerJoin('sales', 'sales.id', 'refunds.original_sale_id')
    .select(db.fn.sum('refunds.refund_amount').as('total_refunds'))
    .where('sales.shift_id', '=', shift.id)
    .where('refunds.tenant_id', '=', tenantId)
    .where('refunds.status', '=', 'completed')
    .executeTakeFirst();

  // Payment breakdown
  const paymentBreakdown = await db
    .selectFrom('payments')
    .innerJoin('sales', 'sales.id', 'payments.sale_id')
    .select(['payments.method', db.fn.sum('payments.amount').as('total')])
    .where('sales.shift_id', '=', shift.id)
    .where('sales.tenant_id', '=', tenantId)
    .groupBy('payments.method')
    .execute();

  const paymentSummary: Record<string, number> = { cash: 0, upi: 0, card: 0 };
  for (const p of paymentBreakdown) {
    paymentSummary[p.method] = Number(p.total);
  }

  // Close the shift
  await db
    .updateTable('shifts')
    .set({
      closed_at: new Date(),
      closing_cash: String(closingCash),
      expected_cash: String(expectedCash),
      cash_discrepancy: String(discrepancy),
      status: 'closed',
    })
    .where('id', '=', shift.id)
    .execute();

  return {
    shift_id: shift.id,
    opened_at: shift.opened_at,
    closed_at: new Date().toISOString(),
    opening_cash: Number(shift.opening_cash),
    closing_cash: closingCash,
    expected_cash: expectedCash,
    discrepancy,
    total_sales: Number(salesStats?.total_sales ?? 0),
    total_transactions: Number(salesStats?.total_transactions ?? 0),
    total_refunds: Number(refundStats?.total_refunds ?? 0),
    payment_summary: paymentSummary,
  };
}

export async function getOpenShift(tenantId: string, cashierId: string) {
  return db
    .selectFrom('shifts')
    .selectAll()
    .where('tenant_id', '=', tenantId)
    .where('cashier_id', '=', cashierId)
    .where('status', '=', 'open')
    .executeTakeFirst();
}
