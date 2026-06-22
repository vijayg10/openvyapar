import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Input,
  Table,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';
import ExportButton from '../../components/reports/ExportButton';

interface SalesRow {
  period: string;
  transactions: number;
  total_sales: number;
  total_discount: number;
  total_tax: number;
  avg_ticket: number;
}

export default function SalesReportPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');

  const [rows, setRows] = useState<SalesRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  const fetchReport = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ from: dateFrom, to: dateTo });
      const res = await api<{ success: boolean; data: SalesRow[] }>(`/api/reports/sales?${params}`);
      setRows(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const totals = rows.reduce(
    (acc, r) => ({
      sales: acc.sales + (r.total_sales ?? 0),
      transactions: acc.transactions + (r.transactions ?? 0),
      discount: acc.discount + (r.total_discount ?? 0),
      tax: acc.tax + (r.total_tax ?? 0),
    }),
    { sales: 0, transactions: 0, discount: 0, tax: 0 }
  );
  const avgTicket = totals.transactions > 0 ? totals.sales / totals.transactions : 0;

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col><h2>{t('salesReport')}</h2></Col>
        <Col xs="auto">
          <ExportButton endpoint="/api/reports/export/sales" params={{ from: dateFrom, to: dateTo }} />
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
      ) : (
        <>
          <Row className="mb-4">
            <Col xs={6} md={3} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">{t('totalSales')}</div>
                  <div className="fs-4 fw-bold">{totals.sales.toFixed(2)}</div>
                </CardBody>
              </Card>
            </Col>
            <Col xs={6} md={3} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">{t('totalTransactions')}</div>
                  <div className="fs-4 fw-bold">{totals.transactions}</div>
                </CardBody>
              </Card>
            </Col>
            <Col xs={6} md={3} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">{t('avgTicket')}</div>
                  <div className="fs-4 fw-bold">{avgTicket.toFixed(2)}</div>
                </CardBody>
              </Card>
            </Col>
            <Col xs={6} md={3} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">Total Tax</div>
                  <div className="fs-4 fw-bold">{totals.tax.toFixed(2)}</div>
                </CardBody>
              </Card>
            </Col>
          </Row>

          <Card>
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Period</th>
                  <th className="text-end">{t('totalSales')}</th>
                  <th className="text-end">{t('totalTransactions')}</th>
                  <th className="text-end">Discount</th>
                  <th className="text-end">Tax</th>
                  <th className="text-end">{t('avgTicket')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    <td>{new Date(row.period).toLocaleDateString()}</td>
                    <td className="text-end">{(row.total_sales ?? 0).toFixed(2)}</td>
                    <td className="text-end">{row.transactions ?? 0}</td>
                    <td className="text-end">{(row.total_discount ?? 0).toFixed(2)}</td>
                    <td className="text-end">{(row.total_tax ?? 0).toFixed(2)}</td>
                    <td className="text-end">{(row.avg_ticket ?? 0).toFixed(2)}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-muted">{tc('common.noResults')}</td></tr>
                )}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </Container>
  );
}
