import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Input,
  Spinner,
  Alert,
  Badge,
  Pagination,
  PaginationItem,
  PaginationLink,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';

interface Refund {
  id: string;
  sale_id: string;
  invoice_number: string;
  amount: number;
  method: string;
  reason: string;
  created_by: string;
  created_at: string;
}

interface PaginatedResponse {
  success: boolean;
  data: Refund[];
  meta: { page: number; limit: number; total: number };
}

export default function RefundListPage() {
  const { t } = useTranslation('refunds');
  const { t: ts } = useTranslation('sales');
  const { t: tc } = useTranslation('common');

  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const limit = 20;

  const fetchRefunds = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      const res = await api<PaginatedResponse>(`/api/refunds?${params.toString()}`);
      setRefunds(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load refunds');
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo]);

  useEffect(() => {
    fetchRefunds();
  }, [fetchRefunds]);

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const items: React.ReactNode[] = [];
    items.push(
      <PaginationItem key="prev" disabled={page === 1}>
        <PaginationLink previous onClick={() => setPage(page - 1)} />
      </PaginationItem>,
    );
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i++) {
      items.push(
        <PaginationItem key={i} active={i === page}>
          <PaginationLink onClick={() => setPage(i)}>{i}</PaginationLink>
        </PaginationItem>,
      );
    }
    items.push(
      <PaginationItem key="next" disabled={page === totalPages}>
        <PaginationLink next onClick={() => setPage(page + 1)} />
      </PaginationItem>,
    );
    return <Pagination className="justify-content-center mt-3">{items}</Pagination>;
  };

  return (
    <Container fluid className="py-3">
      <Row className="mb-3">
        <Col><h2>{t('history')}</h2></Col>
      </Row>

      <Row className="mb-3">
        <Col xs={6} md={3} className="mb-2">
          <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : refunds.length === 0 ? (
        <Alert color="info">{ts('noSales')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{ts('invoiceNumber')}</th>
                <th>{ts('date')}</th>
                <th className="text-end">Amount</th>
                <th>{t('refundMethod')}</th>
                <th>{t('reason')}</th>
                <th>Processed By</th>
              </tr>
            </thead>
            <tbody>
              {refunds.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/sales/${r.sale_id}`}>{r.invoice_number}</Link></td>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                  <td className="text-end">{r.amount.toFixed(2)}</td>
                  <td><Badge color="info">{r.method}</Badge></td>
                  <td>{r.reason}</td>
                  <td>{r.created_by}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {renderPagination()}
        </>
      )}
    </Container>
  );
}
