import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardHeader,
  Input,
  Table,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';
import ExportButton from '../../components/reports/ExportButton';

interface ProductReportData {
  top_products: Array<{
    product_name: string;
    quantity_sold: number;
    revenue: number;
  }>;
  top_categories: Array<{
    category_name: string;
    quantity_sold: number;
    revenue: number;
  }>;
}

export default function ProductReportPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<ProductReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      const res = await api<{ success: boolean; data: ProductReportData }>(`/api/reports/products?${params.toString()}`);
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col><h2>{t('productReport')}</h2></Col>
        <Col xs="auto">
          <ExportButton endpoint="/api/reports/products/export" params={{ from: dateFrom, to: dateTo }} />
        </Col>
      </Row>

      <Row className="mb-3">
        <Col xs={6} md={3}>
          <label className="small text-muted">{t('from')}</label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </Col>
        <Col xs={6} md={3}>
          <label className="small text-muted">{t('to')}</label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : data ? (
        <Row>
          <Col md={6}>
            <Card className="mb-3">
              <CardHeader>{t('topProducts')}</CardHeader>
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Product</th>
                    <th className="text-end">Qty Sold</th>
                    <th className="text-end">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top_products.map((p, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{p.product_name}</td>
                      <td className="text-end">{p.quantity_sold}</td>
                      <td className="text-end">{p.revenue.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </Col>
          <Col md={6}>
            <Card className="mb-3">
              <CardHeader>{t('topCategories')}</CardHeader>
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Category</th>
                    <th className="text-end">Qty Sold</th>
                    <th className="text-end">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top_categories.map((c, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{c.category_name}</td>
                      <td className="text-end">{c.quantity_sold}</td>
                      <td className="text-end">{c.revenue.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </Col>
        </Row>
      ) : null}
    </Container>
  );
}
