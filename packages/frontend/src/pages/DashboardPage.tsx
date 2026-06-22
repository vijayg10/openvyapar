import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardHeader,
  Table,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';

interface DashboardData {
  today: {
    total_sales: number;
    total_transactions: number;
    avg_ticket: number;
    total_refunds: number;
    net_sales: number;
  };
  payment_breakdown: Array<{ method: string; total: number; count: number }>;
  top_products: Array<{ product_name: string; total_quantity: number; total_revenue: number }>;
  top_categories: Array<{ category_name: string; total_revenue: number }>;
  low_stock_count: number;
  open_shifts: number;
}

export default function DashboardPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');
  const { user } = useAuth();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: DashboardData }>('/api/reports/dashboard');
      setData(res.data);
    } catch (err: any) {
      if (err?.status === 403) {
        setAccessDenied(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  if (accessDenied) {
    return (
      <Container className="py-3">
        <h2 className="mb-4">{t('dashboard')}</h2>
        <Card>
          <CardBody className="text-center py-5">
            <h5 className="mb-3">Welcome, {user?.name}!</h5>
            <p className="text-muted mb-4">Open a shift and start selling from the POS.</p>
            <Link to="/pos" className="btn btn-primary btn-lg">Go to POS</Link>
          </CardBody>
        </Card>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="py-3">
        <Alert color="danger">{error}</Alert>
      </Container>
    );
  }

  if (!data) return null;

  const today = data.today ?? { total_sales: 0, total_transactions: 0, avg_ticket: 0, total_refunds: 0, net_sales: 0 };

  return (
    <Container fluid className="py-3">
      <h2 className="mb-4">{t('dashboard')}</h2>

      <Row className="mb-4">
        <Col xs={6} md={3} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('totalSales')}</div>
              <div className="fs-3 fw-bold">{(today.total_sales ?? 0).toFixed(2)}</div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('totalTransactions')}</div>
              <div className="fs-3 fw-bold">{today.total_transactions ?? 0}</div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('avgTicket')}</div>
              <div className="fs-3 fw-bold">{(today.avg_ticket ?? 0).toFixed(2)}</div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('netSales')}</div>
              <div className="fs-3 fw-bold">{(today.net_sales ?? 0).toFixed(2)}</div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col xs={12} md={6} className="mb-3">
          <Card className="mb-3">
            <CardHeader>{t('topProducts')}</CardHeader>
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-end">Qty Sold</th>
                  <th className="text-end">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {(data.top_products ?? []).map((p, i) => (
                  <tr key={i}>
                    <td>{p.product_name}</td>
                    <td className="text-end">{p.total_quantity}</td>
                    <td className="text-end">{(p.total_revenue ?? 0).toFixed(2)}</td>
                  </tr>
                ))}
                {(!data.top_products || data.top_products.length === 0) && (
                  <tr><td colSpan={3} className="text-center text-muted">{tc('common.noResults')}</td></tr>
                )}
              </tbody>
            </Table>
          </Card>
        </Col>
        <Col xs={12} md={3} className="mb-3">
          <Card className="mb-3">
            <CardHeader>Payment Breakdown</CardHeader>
            <Table responsive className="mb-0">
              <tbody>
                {(data.payment_breakdown ?? []).map((p, i) => (
                  <tr key={i}>
                    <td className="text-capitalize">{p.method}</td>
                    <td className="text-end">{(p.total ?? 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Col>
        <Col xs={12} md={3}>
          <Card className="mb-3">
            <CardBody className="text-center">
              <div className="text-muted small">Low Stock Alerts</div>
              <div className="fs-3 fw-bold text-danger">{data.low_stock_count ?? 0}</div>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">Open Shifts</div>
              <div className="fs-3 fw-bold">{data.open_shifts ?? 0}</div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
