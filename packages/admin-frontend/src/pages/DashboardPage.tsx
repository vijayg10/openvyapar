import React, { useEffect, useState } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardTitle,
  Table,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface OverviewData {
  tenants: { total: number; active: number; suspended: number };
  transactions: { total: number; total_sales: string };
  top_tenants: Array<{
    id: string;
    business_name: string;
    transaction_count: number;
    total_sales: string;
  }>;
}

export default function DashboardPage() {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ success: boolean; data: OverviewData }>('/api/admin/reports/overview')
      .then((res) => setData(res.data))
      .catch(() => setError('Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Container className="text-center py-5">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container>
        <Alert color="danger">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container fluid>
      <h2 className="mb-4">{t('dashboard.title')}</h2>

      <Row className="mb-4">
        <Col md={3}>
          <Card>
            <CardBody className="text-center">
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.totalTenants')}
              </CardTitle>
              <h3>{data?.tenants.total ?? 0}</h3>
            </CardBody>
          </Card>
        </Col>
        <Col md={3}>
          <Card>
            <CardBody className="text-center">
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.activeTenants')}
              </CardTitle>
              <h3 className="text-success">{data?.tenants.active ?? 0}</h3>
            </CardBody>
          </Card>
        </Col>
        <Col md={3}>
          <Card>
            <CardBody className="text-center">
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.suspendedTenants')}
              </CardTitle>
              <h3 className="text-warning">{data?.tenants.suspended ?? 0}</h3>
            </CardBody>
          </Card>
        </Col>
        <Col md={3}>
          <Card>
            <CardBody className="text-center">
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.totalTransactions')}
              </CardTitle>
              <h3>{data?.transactions.total ?? 0}</h3>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row className="mb-4">
        <Col md={6}>
          <Card>
            <CardBody className="text-center">
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.totalSales')}
              </CardTitle>
              <h3>{Number(data?.transactions.total_sales ?? 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</h3>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardBody>
          <CardTitle tag="h5">{t('dashboard.topTenants')}</CardTitle>
          <Table responsive striped>
            <thead>
              <tr>
                <th>{t('tenants.businessName')}</th>
                <th>{t('dashboard.totalTransactions')}</th>
                <th>{t('dashboard.totalSales')}</th>
              </tr>
            </thead>
            <tbody>
              {data?.top_tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td>{tenant.business_name}</td>
                  <td>{tenant.transaction_count}</td>
                  <td>
                    {Number(tenant.total_sales).toLocaleString('en-IN', {
                      style: 'currency',
                      currency: 'INR',
                    })}
                  </td>
                </tr>
              ))}
              {(!data?.top_tenants || data.top_tenants.length === 0) && (
                <tr>
                  <td colSpan={3} className="text-center text-muted">
                    {tc('common.noResults')}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </Container>
  );
}
