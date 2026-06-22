import { db } from '../config/database';
import { AppError } from '../middleware/error-handler';
import { RazorpayGateway } from '../utils/payment-gateway/razorpay';
import type { PaymentGateway, PaymentOrder } from '../utils/payment-gateway/interface';
import type { ManualVerifyInput } from '../validators/payment-gateway.validator';

let gateway: PaymentGateway | null = null;

function getGateway(): PaymentGateway {
  if (!gateway) {
    gateway = new RazorpayGateway();
  }
  return gateway;
}

export async function createOrder(
  tenantId: string,
  saleId: string,
  amount: number,
): Promise<PaymentOrder> {
  // Verify the sale exists and belongs to this tenant
  const sale = await db
    .selectFrom('sales')
    .select(['id', 'total', 'status'])
    .where('id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .executeTakeFirst();

  if (!sale) {
    throw new AppError(404, 'NOT_FOUND', 'Sale not found');
  }

  const order = await getGateway().createOrder(amount, saleId);

  // Update payment record with gateway order ID and pending status
  await db
    .updateTable('payments')
    .set({
      verification_status: 'pending',
      gateway_payment_id: order.gatewayOrderId,
    })
    .where('sale_id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .where('method', 'in', ['upi', 'card'])
    .where((eb) =>
      eb.or([
        eb('verification_status', 'is', null),
        eb('verification_status', '=', 'pending'),
      ]),
    )
    .execute();

  return order;
}

export async function getVerificationStatus(
  tenantId: string,
  saleId: string,
): Promise<{ status: string; gateway_payment_id: string | null }> {
  const payment = await db
    .selectFrom('payments')
    .select(['verification_status', 'gateway_payment_id'])
    .where('sale_id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .where('method', 'in', ['upi', 'card'])
    .orderBy('created_at', 'desc')
    .executeTakeFirst();

  if (!payment) {
    throw new AppError(404, 'NOT_FOUND', 'No digital payment found for this sale');
  }

  // If we have a gateway order ID and status is still pending, poll the gateway
  if (payment.verification_status === 'pending' && payment.gateway_payment_id) {
    const gatewayStatus = await getGateway().checkPaymentStatus(payment.gateway_payment_id);

    if (gatewayStatus.status !== 'pending') {
      // Update the payment record
      await db
        .updateTable('payments')
        .set({
          verification_status: gatewayStatus.status === 'verified' ? 'verified' : 'failed',
          gateway_payment_id: gatewayStatus.paymentId ?? payment.gateway_payment_id,
        })
        .where('sale_id', '=', saleId)
        .where('tenant_id', '=', tenantId)
        .where('gateway_payment_id', '=', payment.gateway_payment_id)
        .execute();

      return {
        status: gatewayStatus.status === 'verified' ? 'verified' : 'failed',
        gateway_payment_id: gatewayStatus.paymentId ?? payment.gateway_payment_id,
      };
    }
  }

  return {
    status: payment.verification_status ?? 'unknown',
    gateway_payment_id: payment.gateway_payment_id,
  };
}

export async function manualVerify(
  tenantId: string,
  saleId: string,
  input: ManualVerifyInput,
  verifiedBy: string,
): Promise<void> {
  const result = await db
    .updateTable('payments')
    .set({
      verification_status: 'manual',
      reference_number: input.reference_number,
    })
    .where('sale_id', '=', saleId)
    .where('tenant_id', '=', tenantId)
    .where('method', 'in', ['upi', 'card'])
    .execute();

  const updated = result[0]?.numUpdatedRows ?? 0n;
  if (updated === 0n) {
    throw new AppError(404, 'NOT_FOUND', 'No digital payment found for this sale');
  }

  // Log the manual verification event
  await db
    .insertInto('tenant_events')
    .values({
      tenant_id: tenantId,
      actor_id: verifiedBy,
      action: 'payment.manual_verify',
      target_type: 'sale',
      target_id: saleId,
      details: JSON.stringify({
        reference_number: input.reference_number,
        notes: input.notes,
      }),
    })
    .execute();
}

export async function processWebhook(
  body: unknown,
  signature: string,
): Promise<{ processed: boolean }> {
  const gw = getGateway();

  // Verify signature
  if (!gw.verifyWebhook(body, signature)) {
    throw new AppError(401, 'INVALID_SIGNATURE', 'Webhook signature verification failed');
  }

  const payload = body as {
    event: string;
    payload: {
      payment: {
        entity: {
          id: string;
          order_id: string;
          status: string;
          amount: number;
        };
      };
    };
  };

  const event = payload.event;
  const paymentEntity = payload.payload?.payment?.entity;

  if (!paymentEntity?.order_id) {
    return { processed: false };
  }

  // Only process payment.captured and payment.failed events
  if (event !== 'payment.captured' && event !== 'payment.failed') {
    return { processed: false };
  }

  const newStatus = event === 'payment.captured' ? 'verified' : 'failed';

  // Idempotent: only update if still pending
  const result = await db
    .updateTable('payments')
    .set({
      verification_status: newStatus,
      gateway_payment_id: paymentEntity.id,
    })
    .where('gateway_payment_id', '=', paymentEntity.order_id)
    .where('verification_status', '=', 'pending')
    .execute();

  const updated = result[0]?.numUpdatedRows ?? 0n;

  return { processed: updated > 0n };
}
