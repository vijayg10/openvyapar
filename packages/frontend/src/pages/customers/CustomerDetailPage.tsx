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
  Spinner,
  Alert,
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  gstin: string | null;
  credit_balance: number;
  total_purchases: number;
  notes: string | null;
  created_at: string;
}

interface Purchase {
  id: string;
  invoice_number: string;
  date: string;
  total: number;
  status: string;
}

export default function CustomerDetailPage() {
  const { t } = useTranslation('customers');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCustomer = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [custRes, purchRes] = await Promise.all([
        api<{ success: boolean; data: Customer }>(`/api/customers/${id}`),
        api<{ success: boolean; data: Purchase[] }>(`/api/customers/${id}/purchases`),
      ]);
      setCustomer(custRes.data);
      setPurchases(purchRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customer');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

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
        <Button color="secondary" onClick={() => navigate('/customers')}>{tc('common.back')}</Button>
      </Container>
    );
  }

  if (!customer) return null;

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <Button color="link" className="p-0 me-2" onClick={() => navigate('/customers')}>
            {tc('common.back')}
          </Button>
          <h2 className="d-inline">{customer.name}</h2>
        </Col>
        <Col xs="auto">
          <Button color="primary" onClick={() => navigate(`/customers/${id}/edit`)}>
            {tc('common.edit')}
          </Button>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={6}>
          <Card>
            <CardHeader>{t('title')}</CardHeader>
            <CardBody>
              <div><strong>{t('phone')}:</strong> {customer.phone}</div>
              <div><strong>{t('email')}:</strong> {customer.email ?? '-'}</div>
              <div><strong>{t('address')}:</strong> {customer.address ?? '-'}</div>
              <div><strong>{t('gstin')}:</strong> {customer.gstin ?? '-'}</div>
              {customer.notes && <div className="mt-2"><strong>{t('notes')}:</strong> {customer.notes}</div>}
            </CardBody>
          </Card>
        </Col>
        <Col md={6}>
          <Card>
            <CardHeader>{t('transactions')}</CardHeader>
            <CardBody>
              <Row>
                <Col xs={6} className="text-center">
                  <div className="text-muted small">{t('totalPurchases')}</div>
                  <div className="fs-4 fw-bold">{customer.total_purchases.toFixed(2)}</div>
                </Col>
                <Col xs={6} className="text-center">
                  <div className="text-muted small">{t('creditBalance')}</div>
                  <div className="fs-4 fw-bold">{customer.credit_balance.toFixed(2)}</div>
                </Col>
              </Row>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardHeader>{t('purchaseHistory')}</CardHeader>
        {purchases.length === 0 ? (
          <CardBody>
            <Alert color="info" className="mb-0">{t('noCustomers')}</Alert>
          </CardBody>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th className="text-end">Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/sales/${p.id}`}>{p.invoice_number}</Link></td>
                  <td>{new Date(p.date).toLocaleDateString()}</td>
                  <td className="text-end">{p.total.toFixed(2)}</td>
                  <td><Badge color={p.status === 'completed' ? 'success' : 'secondary'}>{p.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </Container>
  );
}
