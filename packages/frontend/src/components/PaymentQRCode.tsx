import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Button,
  Spinner,
  Alert,
  Badge,
} from 'reactstrap';
import { api } from '../services/api';

interface PaymentQRCodeProps {
  saleId: string;
  amount: number;
  onVerified: () => void;
  onCancel: () => void;
}

interface OrderResponse {
  gatewayOrderId: string;
  qrCodeUrl: string;
  amount: number;
  expiresAt: string;
}

interface VerificationResponse {
  status: string;
  gateway_payment_id: string | null;
}

export default function PaymentQRCode({
  saleId,
  amount,
  onVerified,
  onCancel,
}: PaymentQRCodeProps) {
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<string>('pending');
  const [countdown, setCountdown] = useState(600); // 10 minutes in seconds
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  }, []);

  // Create the payment order
  useEffect(() => {
    let cancelled = false;

    async function initOrder() {
      setLoading(true);
      setError('');
      try {
        const res = await api<{ success: boolean; data: OrderResponse }>(
          '/api/payments/create-order',
          {
            method: 'POST',
            body: JSON.stringify({ sale_id: saleId, amount }),
          },
        );
        if (!cancelled) {
          setOrder(res.data);
          // Calculate countdown from expiresAt
          const expiresMs = new Date(res.data.expiresAt).getTime() - Date.now();
          setCountdown(Math.max(0, Math.floor(expiresMs / 1000)));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to create payment order');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initOrder();
    return () => {
      cancelled = true;
    };
  }, [saleId, amount]);

  // Poll for verification status every 3 seconds
  useEffect(() => {
    if (!order || status !== 'pending') return;

    const poll = async () => {
      try {
        const res = await api<{ success: boolean; data: VerificationResponse }>(
          `/api/payments/${saleId}/verification-status`,
        );
        const newStatus = res.data.status;
        setStatus(newStatus);

        if (newStatus === 'verified' || newStatus === 'manual') {
          stopPolling();
          onVerified();
        } else if (newStatus === 'failed') {
          stopPolling();
        }
      } catch {
        // Silently continue polling on transient errors
      }
    };

    pollRef.current = setInterval(poll, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [order, status, saleId, onVerified, stopPolling]);

  // Countdown timer
  useEffect(() => {
    if (!order || status !== 'pending') return;

    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          stopPolling();
          setStatus('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [order, status, stopPolling]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'verified':
        return <Badge color="success" className="fs-6">Verified</Badge>;
      case 'failed':
        return <Badge color="danger" className="fs-6">Failed</Badge>;
      case 'timeout':
        return <Badge color="warning" className="fs-6">Timed Out</Badge>;
      case 'manual':
        return <Badge color="info" className="fs-6">Manually Verified</Badge>;
      default:
        return <Badge color="secondary" className="fs-6">Waiting for Payment</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <Spinner />
          <p className="mt-2">Creating payment order...</p>
        </CardBody>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardBody>
          <Alert color="danger">{error}</Alert>
          <Button color="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="d-flex justify-content-between align-items-center">
        <span className="fw-bold">UPI Payment</span>
        {getStatusBadge()}
      </CardHeader>
      <CardBody className="text-center">
        {order && status === 'pending' && (
          <>
            <div className="mb-3">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(order.qrCodeUrl)}`}
                alt="Payment QR Code"
                width={250}
                height={250}
                style={{ border: '1px solid #dee2e6', borderRadius: 8 }}
              />
            </div>
            <h4 className="mb-2">
              &#8377; {order.amount.toFixed(2)}
            </h4>
            <p className="text-muted mb-1">Scan QR code to pay via UPI</p>
            <p className="mb-3">
              Time remaining:{' '}
              <span className={countdown < 60 ? 'text-danger fw-bold' : 'fw-bold'}>
                {formatTime(countdown)}
              </span>
            </p>
            <div className="d-flex justify-content-center gap-2">
              <Spinner size="sm" color="primary" />
              <span className="text-muted">Waiting for payment confirmation...</span>
            </div>
          </>
        )}

        {status === 'verified' && (
          <div className="py-4">
            <div className="text-success mb-3" style={{ fontSize: 48 }}>
              &#10003;
            </div>
            <h5 className="text-success">Payment Verified!</h5>
            <p className="text-muted">
              Amount: &#8377; {order?.amount.toFixed(2)}
            </p>
          </div>
        )}

        {status === 'failed' && (
          <div className="py-4">
            <Alert color="danger">
              Payment failed. Please try again or use a different payment method.
            </Alert>
          </div>
        )}

        {status === 'timeout' && (
          <div className="py-4">
            <Alert color="warning">
              Payment timed out. Please try again or use a different payment method.
            </Alert>
          </div>
        )}

        <div className="mt-3">
          <Button color="secondary" outline onClick={onCancel}>
            {status === 'pending' ? 'Cancel Payment' : 'Close'}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
