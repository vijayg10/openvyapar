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

interface CashierRow {
  cashier_name: string;
  total_sales: number;
  transaction_count: number;
  avg_ticket: number;
  refunds: number;
}

interface CashierReportData {
  cashiers: CashierRow[];
}

export default function CashierReportPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<CashierReportData | null>(null);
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
      const res = await api<{ success: boolean; data: CashierReportData }>(`/api/reports/cashiers?${params.toString()}`);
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
        <Col><h2>{t('cashierReport')}</h2></Col>
        <Col xs="auto">
          <ExportButton endpoint="/api/reports/cashiers/export" params={{ from: dateFrom, to: dateTo }} />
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
        <Card>
          <CardBody className="p-0">
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Cashier</th>
                  <th className="text-end">{t('totalSales')}</th>
                  <th className="text-end">{t('totalTransactions')}</th>
                  <th className="text-end">{t('avgTicket')}</th>
                  <th className="text-end">Refunds</th>
                </tr>
              </thead>
              <tbody>
                {data.cashiers.map((c, i) => (
                  <tr key={i}>
                    <td>{c.cashier_name}</td>
                    <td className="text-end">{c.total_sales.toFixed(2)}</td>
                    <td className="text-end">{c.transaction_count}</td>
                    <td className="text-end">{c.avg_ticket.toFixed(2)}</td>
                    <td className="text-end">{c.refunds.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      ) : null}
    </Container>
  );
}
