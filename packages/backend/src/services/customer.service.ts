import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import type { CreateCustomerInput, UpdateCustomerInput } from '../validators/customer.validators';

interface ListCustomersFilters {
  page?: number;
  limit?: number;
  search?: string;
}

export async function listCustomers(tenantId: string, filters: ListCustomersFilters) {
  const page = filters.page ?? 1;
  const limit = Math.min(filters.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  let query = db
    .selectFrom('customers')
    .select([
      'id',
      'name',
      'phone',
      'email',
      'gstin',
      'credit_balance',
      'created_at',
    ])
    .where('tenant_id', '=', tenantId);

  let countQuery = db
    .selectFrom('customers')
    .select(db.fn.count('id').as('total'))
    .where('tenant_id', '=', tenantId);

  if (filters.search) {
    const searchTerm = `%${filters.search}%`;
    const searchFilter = (eb: any) =>
      eb.or([
        eb('name', 'ilike', searchTerm),
        eb('phone', 'ilike', searchTerm),
      ]);
    query = query.where(searchFilter);
    countQuery = countQuery.where(searchFilter);
  }

  const [customers, countResult] = await Promise.all([
    query.orderBy('name', 'asc').limit(limit).offset(offset).execute(),
    countQuery.executeTakeFirst(),
  ]);

  return {
    data: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      gstin: c.gstin,
      credit_balance: Number(c.credit_balance),
      created_at: c.created_at,
    })),
    meta: { page, limit, total: Number(countResult?.total ?? 0) },
  };
}

export async function getCustomer(tenantId: string, customerId: string) {
  const customer = await db
    .selectFrom('customers')
    .selectAll()
    .where('id', '=', customerId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!customer) {
    throw new AppError(404, 'NOT_FOUND', 'Customer not found');
  }

  // Purchase history summary
  const salesAgg = await db
    .selectFrom('sales')
    .select([
      db.fn.count('id').as('total_transactions'),
      db.fn.sum('total').as('total_spend'),
      db.fn.avg('total').as('avg_ticket'),
      db.fn.max('sale_date').as('last_purchase'),
    ])
    .where('tenant_id', '=', tenantId)
    .where('customer_id', '=', customerId)
    .where('status', 'in', ['completed', 'partially_refunded'])
    .executeTakeFirst();

  const recentPurchases = await db
    .selectFrom('sales')
    .select(['id', 'invoice_number', 'sale_date', 'total', 'status'])
    .where('tenant_id', '=', tenantId)
    .where('customer_id', '=', customerId)
    .orderBy('sale_date', 'desc')
    .limit(10)
    .execute();

  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    gstin: customer.gstin,
    notes: customer.notes,
    credit_balance: Number(customer.credit_balance),
    created_at: customer.created_at,
    updated_at: customer.updated_at,
    purchase_history: {
      total_transactions: Number(salesAgg?.total_transactions ?? 0),
      total_spend: Number(salesAgg?.total_spend ?? 0),
      avg_ticket: Number(salesAgg?.avg_ticket ?? 0),
      last_purchase: salesAgg?.last_purchase ?? null,
      recent_purchases: recentPurchases.map((s) => ({
        sale_id: s.id,
        invoice_number: s.invoice_number,
        date: s.sale_date,
        total: Number(s.total),
        status: s.status,
      })),
    },
  };
}

export async function createCustomer(tenantId: string, data: CreateCustomerInput) {
  // Check phone uniqueness per tenant
  const existing = await db
    .selectFrom('customers')
    .select('id')
    .where('tenant_id', '=', tenantId)
    .where('phone', '=', data.phone)
    .executeTakeFirst();

  if (existing) {
    throw new AppError(409, 'DUPLICATE_PHONE', 'A customer with this phone number already exists');
  }

  const customer = await db
    .insertInto('customers')
    .values({
      tenant_id: tenantId,
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
      address: data.address ?? null,
      gstin: data.gstin ?? null,
      notes: data.notes ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    gstin: customer.gstin,
    notes: customer.notes,
    credit_balance: Number(customer.credit_balance),
    created_at: customer.created_at,
  };
}

export async function updateCustomer(tenantId: string, customerId: string, data: UpdateCustomerInput) {
  // Verify customer exists
  const existing = await db
    .selectFrom('customers')
    .select('id')
    .where('id', '=', customerId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Customer not found');
  }

  // Check phone uniqueness if phone is being updated
  if (data.phone) {
    const duplicate = await db
      .selectFrom('customers')
      .select('id')
      .where('tenant_id', '=', tenantId)
      .where('phone', '=', data.phone)
      .where('id', '!=', customerId)
      .executeTakeFirst();

    if (duplicate) {
      throw new AppError(409, 'DUPLICATE_PHONE', 'A customer with this phone number already exists');
    }
  }

  const updateData: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.gstin !== undefined) updateData.gstin = data.gstin;
  if (data.notes !== undefined) updateData.notes = data.notes;

  const customer = await db
    .updateTable('customers')
    .set(updateData)
    .where('id', '=', customerId)
    .where('tenant_id', '=', tenantId)
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    gstin: customer.gstin,
    notes: customer.notes,
    credit_balance: Number(customer.credit_balance),
    updated_at: customer.updated_at,
  };
}
