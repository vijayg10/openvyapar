import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Button,
  Badge,
  Spinner,
  Alert,
  Pagination,
  PaginationItem,
  PaginationLink,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface LowStockItem {
  product_id: string;
  product_name: string;
  sku: string;
  variant_id: string | null;
  variant_name: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  shortage: number;
}

interface PaginatedResponse {
  success: boolean;
  data: LowStockItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
  };
}

export default function LowStockPage() {
  const { t } = useTranslation('inventory');
  const { t: tp } = useTranslation('products');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [items, setItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  const fetchLowStock = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));

      const res = await api<PaginatedResponse>(`/api/inventory/low-stock?${params.toString()}`);
      setItems(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load low stock items');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchLowStock();
  }, [fetchLowStock]);

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const paginationItems: React.ReactNode[] = [];

    paginationItems.push(
      <PaginationItem key="prev" disabled={page === 1}>
        <PaginationLink previous onClick={() => setPage(page - 1)} />
      </PaginationItem>,
    );

    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);

    for (let i = startPage; i <= endPage; i++) {
      paginationItems.push(
        <PaginationItem key={i} active={i === page}>
          <PaginationLink onClick={() => setPage(i)}>{i}</PaginationLink>
        </PaginationItem>,
      );
    }

    paginationItems.push(
      <PaginationItem key="next" disabled={page === totalPages}>
        <PaginationLink next onClick={() => setPage(page + 1)} />
      </PaginationItem>,
    );

    return <Pagination className="justify-content-center mt-3">{paginationItems}</Pagination>;
  };

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{t('lowStockAlerts')}</h2>
        </Col>
        <Col xs="auto">
          <Button color="secondary" outline onClick={() => navigate('/inventory')}>
            {tc('common.back')}
          </Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : items.length === 0 ? (
        <Alert color="success">{t('noLowStock')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{tp('name')}</th>
                <th>{tp('sku')}</th>
                <th>{t('currentStock')}</th>
                <th>{t('threshold')}</th>
                <th>{t('shortage')}</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const key = `${item.product_id}-${item.variant_id ?? 'base'}`;
                return (
                  <tr key={key}>
                    <td>
                      <Link to={`/products/${item.product_id}/edit`}>
                        {item.product_name}
                        {item.variant_name ? ` (${item.variant_name})` : ''}
                      </Link>
                    </td>
                    <td>{item.sku}</td>
                    <td>
                      <Badge color="danger">{item.stock_quantity}</Badge>
                    </td>
                    <td>{item.low_stock_threshold}</td>
                    <td>
                      <Badge color="warning">{item.shortage}</Badge>
                    </td>
                    <td>
                      <Link
                        to="/inventory"
                        className="btn btn-primary btn-sm"
                      >
                        {t('adjustStock')}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {renderPagination()}
        </>
      )}
    </Container>
  );
}
