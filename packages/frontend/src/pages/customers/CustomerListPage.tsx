import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Input,
  Button,
  Spinner,
  Alert,
  Pagination,
  PaginationItem,
  PaginationLink,
  InputGroup,
  InputGroupText,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  gstin: string | null;
  credit_balance: number;
  total_purchases: number;
  created_at: string;
}

interface PaginatedResponse {
  success: boolean;
  data: Customer[];
  meta: { page: number; limit: number; total: number };
}

export default function CustomerListPage() {
  const { t } = useTranslation('customers');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set('search', search);
      const res = await api<PaginatedResponse>(`/api/customers?${params.toString()}`);
      setCustomers(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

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
        <Col><h2>{t('title')}</h2></Col>
        <Col xs="auto">
          <Button color="primary" onClick={() => navigate('/customers/new')}>
            {t('createCustomer')}
          </Button>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={6}>
          <InputGroup>
            <InputGroupText>{tc('common.search')}</InputGroupText>
            <Input
              type="text"
              placeholder={t('name') + ' / ' + t('phone')}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </InputGroup>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : customers.length === 0 ? (
        <Alert color="info">{t('noCustomers')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{t('name')}</th>
                <th>{t('phone')}</th>
                <th>{t('email')}</th>
                <th>{t('gstin')}</th>
                <th className="text-end">{t('creditBalance')}</th>
                <th className="text-end">{t('totalPurchases')}</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/customers/${c.id}`}>{c.name}</Link></td>
                  <td>{c.phone}</td>
                  <td>{c.email ?? '-'}</td>
                  <td>{c.gstin ?? '-'}</td>
                  <td className="text-end">{(c.credit_balance ?? 0).toFixed(2)}</td>
                  <td className="text-end">{(c.total_purchases ?? 0).toFixed(2)}</td>
                  <td>
                    <Button color="primary" size="sm" className="me-1" onClick={() => navigate(`/customers/${c.id}/edit`)}>
                      {tc('common.edit')}
                    </Button>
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
