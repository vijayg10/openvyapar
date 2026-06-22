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

interface TaxRow {
  tax_rate: number;
  taxable_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total_tax: number;
}

interface TaxReportData {
  summary: TaxRow[];
  total_taxable: number;
  total_cgst: number;
  total_sgst: number;
  total_igst: number;
  total_tax: number;
}

export default function TaxReportPage() {
  const { t } = useTranslation('reports');
  const { t: ti } = useTranslation('invoices');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<TaxReportData | null>(null);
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
      const res = await api<{ success: boolean; data: TaxReportData }>(`/api/reports/tax?${params.toString()}`);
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
        <Col><h2>{t('taxReport')}</h2></Col>
        <Col xs="auto">
          <ExportButton endpoint="/api/reports/tax/export" params={{ from: dateFrom, to: dateTo }} />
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
          <CardBody>
            <Table responsive bordered>
              <thead>
                <tr>
                  <th>Tax Rate</th>
                  <th className="text-end">{ti('taxableAmount')}</th>
                  <th className="text-end">{ti('cgst')}</th>
                  <th className="text-end">{ti('sgst')}</th>
                  <th className="text-end">{ti('igst')}</th>
                  <th className="text-end">Total Tax</th>
                </tr>
              </thead>
              <tbody>
                {data.summary.map((row, i) => (
                  <tr key={i}>
                    <td>{row.tax_rate}%</td>
                    <td className="text-end">{row.taxable_amount.toFixed(2)}</td>
                    <td className="text-end">{row.cgst.toFixed(2)}</td>
                    <td className="text-end">{row.sgst.toFixed(2)}</td>
                    <td className="text-end">{row.igst.toFixed(2)}</td>
                    <td className="text-end">{row.total_tax.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="fw-bold">
                  <td>Total</td>
                  <td className="text-end">{data.total_taxable.toFixed(2)}</td>
                  <td className="text-end">{data.total_cgst.toFixed(2)}</td>
                  <td className="text-end">{data.total_sgst.toFixed(2)}</td>
                  <td className="text-end">{data.total_igst.toFixed(2)}</td>
                  <td className="text-end">{data.total_tax.toFixed(2)}</td>
                </tr>
              </tfoot>
            </Table>
          </CardBody>
        </Card>
      ) : null}
    </Container>
  );
}
