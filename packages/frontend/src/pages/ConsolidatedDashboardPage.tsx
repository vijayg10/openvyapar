import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Table,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface BranchBreakdown {
  branch_name: string;
  sales_count: number;
  revenue: number;
}

interface ConsolidatedData {
  total_sales: number;
  total_transactions: number;
  total_revenue: number;
  branches: BranchBreakdown[];
}

export default function ConsolidatedDashboardPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<ConsolidatedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: ConsolidatedData }>(
        '/api/reports/dashboard?branch_id=all'
      );
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load consolidated dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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
      </Container>
    );
  }

  if (!data) return null;

  return (
    <Container fluid className="py-3">
      <h2 className="mb-4">{t('consolidatedDashboard')}</h2>

      <Row className="mb-4">
        <Col xs={12} md={4} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('totalSales')}</div>
              <div className="fs-3 fw-bold">{(data.total_revenue ?? 0).toFixed(2)}</div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={12} md={4} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('totalTransactions')}</div>
              <div className="fs-3 fw-bold">{data.total_transactions ?? 0}</div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={12} md={4} className="mb-2">
          <Card>
            <CardBody className="text-center">
              <div className="text-muted small">{t('totalSalesCount')}</div>
              <div className="fs-3 fw-bold">{data.total_sales ?? 0}</div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardBody>
          <h5 className="mb-3">{t('perBranchBreakdown')}</h5>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{t('branchName')}</th>
                <th className="text-end">{t('salesCount')}</th>
                <th className="text-end">{t('revenue')}</th>
              </tr>
            </thead>
            <tbody>
              {(data.branches ?? []).map((branch, i) => (
                <tr key={i}>
                  <td>{branch.branch_name}</td>
                  <td className="text-end">{branch.sales_count}</td>
                  <td className="text-end">{(branch.revenue ?? 0).toFixed(2)}</td>
                </tr>
              ))}
              {(!data.branches || data.branches.length === 0) && (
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
