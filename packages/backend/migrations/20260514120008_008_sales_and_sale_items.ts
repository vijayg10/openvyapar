import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE sales (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
      cashier_id uuid NOT NULL REFERENCES tenant_users(id) ON DELETE RESTRICT,
      shift_id uuid,
      invoice_number varchar(50),
      sale_date timestamptz NOT NULL DEFAULT now(),
      subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
      discount_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
      discount_type varchar(20) CHECK (discount_type IN ('flat','percentage')),
      discount_value numeric(12,2),
      tax_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
      total numeric(12,2) NOT NULL CHECK (total >= 0),
      status varchar(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','held','refunded','partially_refunded')),
      is_inter_state boolean NOT NULL DEFAULT false,
      notes text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_sales_tenant_date ON sales(tenant_id, sale_date DESC);
    CREATE INDEX idx_sales_tenant_invoice ON sales(tenant_id, invoice_number);
    CREATE INDEX idx_sales_tenant_customer ON sales(tenant_id, customer_id);
    CREATE INDEX idx_sales_tenant_cashier ON sales(tenant_id, cashier_id);
    CREATE INDEX idx_sales_tenant_status ON sales(tenant_id, status);

    CREATE TABLE sale_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      variant_id uuid REFERENCES product_variants(id) ON DELETE RESTRICT,
      product_name varchar(255) NOT NULL,
      hsn_sac_code varchar(20),
      quantity integer NOT NULL CHECK (quantity > 0),
      unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
      discount_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
      cgst_rate numeric(5,2),
      sgst_rate numeric(5,2),
      igst_rate numeric(5,2),
      cgst_amount numeric(12,2),
      sgst_amount numeric(12,2),
      igst_amount numeric(12,2),
      line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);
    CREATE INDEX idx_sale_items_tenant_product ON sale_items(tenant_id, product_id);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TABLE IF EXISTS sale_items CASCADE;
    DROP TABLE IF EXISTS sales CASCADE;
  `);
}
