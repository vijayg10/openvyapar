import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Input,
  Button,
  Badge,
  Spinner,
  Alert,
  Pagination,
  PaginationItem,
  PaginationLink,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';

interface Sale {
  id: string;
  invoice_number: string;
  date: string;
  customer_name: string | null;
  cashier_name: string;
  total: number;
  status: string;
}

interface PaginatedResponse {
  success: boolean;
  data: Sale[];
  meta: { page: number; limit: number; total: number };
}

export default function SalesListPage() {
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');

  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [cashierFilter, setCashierFilter] = useState('');
  const limit = 20;

  const fetchSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      if (cashierFilter) params.set('cashier', cashierFilter);

      const res = await api<PaginatedResponse>(`/api/sales?${params.toString()}`);
      setSales(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales');
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, cashierFilter]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const statusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'success';
      case 'refunded': return 'danger';
      case 'partial_refund': return 'warning';
      default: return 'secondary';
    }
  };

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
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{t('title')}</h2>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col xs={6} md={3} className="mb-2">
          <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} placeholder={t('date')} />
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Input
            type="text"
            placeholder={t('cashier')}
            value={cashierFilter}
            onChange={(e) => { setCashierFilter(e.target.value); setPage(1); }}
          />
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : sales.length === 0 ? (
        <Alert color="info">{t('noSales')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{t('invoiceNumber')}</th>
                <th>{t('date')}</th>
                <th>{t('customer')}</th>
                <th>{t('cashier')}</th>
                <th className="text-end">{t('total')}</th>
                <th>{t('status')}</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <td><Link to={`/sales/${sale.id}`}>{sale.invoice_number}</Link></td>
                  <td>{new Date(sale.date).toLocaleDateString()}</td>
                  <td>{sale.customer_name ?? '-'}</td>
                  <td>{sale.cashier_name}</td>
                  <td className="text-end">{sale.total.toFixed(2)}</td>
                  <td><Badge color={statusColor(sale.status)}>{sale.status}</Badge></td>
                  <td>
                    <Link to={`/sales/${sale.id}`}>
                      <Button color="primary" size="sm">{t('viewDetails')}</Button>
                    </Link>
                  </td>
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
