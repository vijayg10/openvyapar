import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardHeader,
  Table,
  Button,
  Badge,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import InvoiceView, { type InvoiceData } from '../../components/invoices/InvoiceView';
import ThermalReceipt from '../../components/invoices/ThermalReceipt';
import RefundModal from '../../components/refunds/RefundModal';

interface SaleItem {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  total: number;
}

interface Payment {
  id: string;
  method: string;
  amount: number;
  created_at: string;
}

interface Refund {
  id: string;
  amount: number;
  reason: string;
  method: string;
  created_at: string;
}

interface SaleDetail {
  id: string;
  invoice_number: string;
  date: string;
  customer_name: string | null;
  cashier_name: string;
  subtotal: number;
  discount: number;
  tax_total: number;
  total: number;
  status: string;
  items: SaleItem[];
  payments: Payment[];
  refunds: Refund[];
  invoice: InvoiceData;
}

export default function SaleDetailPage() {
  const { t } = useTranslation('sales');
  const { t: ti } = useTranslation('invoices');
  const { t: tc } = useTranslation('common');
  const { t: tr } = useTranslation('refunds');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);

  const fetchSale = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: SaleDetail }>(`/api/sales/${id}`);
      setSale(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sale');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSale();
  }, [fetchSale]);

  const handleRefundSuccess = () => {
    setRefundOpen(false);
    fetchSale();
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="py-3">
        <Alert color="danger">{error}</Alert>
        <Button color="secondary" onClick={() => navigate('/sales')}>{tc('common.back')}</Button>
      </Container>
    );
  }

  if (!sale) return null;

  const statusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'success';
      case 'refunded': return 'danger';
      case 'partial_refund': return 'warning';
      default: return 'secondary';
    }
  };

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <Button color="link" className="p-0 me-2" onClick={() => navigate('/sales')}>
            {tc('common.back')}
          </Button>
          <h2 className="d-inline">{t('invoiceNumber')}{sale.invoice_number}</h2>
          <Badge color={statusColor(sale.status)} className="ms-2">{sale.status}</Badge>
        </Col>
        <Col xs="auto" className="d-flex flex-wrap gap-1">
          <Button color="info" size="sm" onClick={() => setShowInvoice(!showInvoice)}>
            {ti('title')}
          </Button>
          <Button color="secondary" size="sm" onClick={() => setShowReceipt(!showReceipt)}>
            {ti('printReceipt')}
          </Button>
          {sale.status === 'completed' && (
            <Button color="warning" size="sm" onClick={() => setRefundOpen(true)}>
              {tr('processRefund')}
            </Button>
          )}
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={6}>
          <Card>
            <CardHeader>{t('title')}</CardHeader>
            <CardBody>
              <div><strong>{t('date')}:</strong> {new Date(sale.date).toLocaleString()}</div>
              <div><strong>{t('customer')}:</strong> {sale.customer_name ?? '-'}</div>
              <div><strong>{t('cashier')}:</strong> {sale.cashier_name}</div>
            </CardBody>
          </Card>
        </Col>
        <Col md={6}>
          <Card>
            <CardHeader>{t('total')}</CardHeader>
            <CardBody>
              <div><strong>{t('subtotal')}:</strong> {sale.subtotal.toFixed(2)}</div>
              {sale.discount > 0 && <div><strong>{t('discount')}:</strong> -{sale.discount.toFixed(2)}</div>}
              <div><strong>{t('tax')}:</strong> {sale.tax_total.toFixed(2)}</div>
              <hr />
              <div className="fs-5"><strong>{t('total')}:</strong> {sale.total.toFixed(2)}</div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* Items */}
      <Card className="mb-3">
        <CardHeader>Items</CardHeader>
        <Table responsive className="mb-0">
          <thead>
            <tr>
              <th>Product</th>
              <th className="text-end">Qty</th>
              <th className="text-end">Price</th>
              <th className="text-end">Tax</th>
              <th className="text-end">{t('total')}</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td>{item.product_name}</td>
                <td className="text-end">{item.quantity}</td>
                <td className="text-end">{item.unit_price.toFixed(2)}</td>
                <td className="text-end">{item.tax_rate}%</td>
                <td className="text-end">{item.total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {/* Payments */}
      <Card className="mb-3">
        <CardHeader>Payments</CardHeader>
        <Table responsive className="mb-0">
          <thead>
            <tr>
              <th>Method</th>
              <th className="text-end">Amount</th>
              <th>{t('date')}</th>
            </tr>
          </thead>
          <tbody>
            {sale.payments.map((p) => (
              <tr key={p.id}>
                <td>{p.method.toUpperCase()}</td>
                <td className="text-end">{p.amount.toFixed(2)}</td>
                <td>{new Date(p.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {/* Refunds */}
      {sale.refunds.length > 0 && (
        <Card className="mb-3">
          <CardHeader>{tr('history')}</CardHeader>
          <Table responsive className="mb-0">
            <thead>
              <tr>
                <th>{t('date')}</th>
                <th className="text-end">Amount</th>
                <th>Method</th>
                <th>{tr('reason')}</th>
              </tr>
            </thead>
            <tbody>
              {sale.refunds.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                  <td className="text-end">{r.amount.toFixed(2)}</td>
                  <td>{r.method}</td>
                  <td>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* Invoice View */}
      {showInvoice && sale.invoice && (
        <Card className="mb-3">
          <CardBody>
            <InvoiceView invoice={sale.invoice} />
          </CardBody>
        </Card>
      )}

      {/* Thermal Receipt */}
      {showReceipt && sale.invoice && (
        <Card className="mb-3">
          <CardBody className="d-flex justify-content-center">
            <ThermalReceipt invoice={sale.invoice} />
          </CardBody>
        </Card>
      )}

      {/* Refund Modal */}
      <RefundModal
        isOpen={refundOpen}
        toggle={() => setRefundOpen(false)}
        saleId={sale.id}
        items={sale.items}
        onRefundComplete={handleRefundSuccess}
      />
    </Container>
  );
}
