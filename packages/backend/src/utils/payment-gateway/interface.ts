export interface PaymentOrder {
  gatewayOrderId: string;
  qrCodeUrl: string;
  amount: number;
  expiresAt: string;
}

export interface PaymentGateway {
  createOrder(amount: number, saleId: string): Promise<PaymentOrder>;
  verifyWebhook(body: unknown, signature: string): boolean;
  checkPaymentStatus(orderId: string): Promise<{ status: string; paymentId?: string }>;
}
