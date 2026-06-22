import crypto from 'crypto';
import Razorpay from 'razorpay';
import { razorpayConfig } from '../../config/razorpay';
import type { PaymentGateway, PaymentOrder } from './interface';

export class RazorpayGateway implements PaymentGateway {
  private client: InstanceType<typeof Razorpay>;

  constructor() {
    this.client = new Razorpay({
      key_id: razorpayConfig.keyId,
      key_secret: razorpayConfig.keySecret,
    });
  }

  async createOrder(amount: number, saleId: string): Promise<PaymentOrder> {
    const amountInPaise = Math.round(amount * 100);

    const order = await this.client.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: saleId,
      notes: { sale_id: saleId },
    });

    // Razorpay does not directly return a QR URL from order creation.
    // We construct a UPI intent link that POS terminals / QR renderers can use.
    const qrCodeUrl = `upi://pay?pa=${razorpayConfig.keyId}@razorpay&pn=Payment&am=${amount}&tr=${order.id}&cu=INR`;

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

    return {
      gatewayOrderId: order.id,
      qrCodeUrl,
      amount,
      expiresAt,
    };
  }

  verifyWebhook(body: unknown, signature: string): boolean {
    if (!razorpayConfig.webhookSecret) return false;

    const expectedSignature = crypto
      .createHmac('sha256', razorpayConfig.webhookSecret)
      .update(JSON.stringify(body))
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );
  }

  async checkPaymentStatus(orderId: string): Promise<{ status: string; paymentId?: string }> {
    const payments = await this.client.orders.fetchPayments(orderId);

    // payments is an array of payment attempts for this order
    const items = (payments as any).items ?? payments;

    if (!Array.isArray(items) || items.length === 0) {
      return { status: 'pending' };
    }

    // Find the first captured/authorized payment
    const captured = items.find((p: any) => p.status === 'captured');
    if (captured) {
      return { status: 'verified', paymentId: captured.id };
    }

    const authorized = items.find((p: any) => p.status === 'authorized');
    if (authorized) {
      return { status: 'verified', paymentId: authorized.id };
    }

    // Check if all attempts failed
    const allFailed = items.every((p: any) => p.status === 'failed');
    if (allFailed) {
      return { status: 'failed' };
    }

    return { status: 'pending' };
  }
}
