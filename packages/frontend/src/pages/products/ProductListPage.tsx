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
  InputGroup,
  InputGroupText,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface Category {
  id: string;
  name: string;
}

interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  hsn_code: string;
  selling_price: number;
  cost_price: number;
  tax_rate: number;
  category: Category | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

interface PaginatedResponse {
  success: boolean;
  data: Product[];
  meta: {
    page: number;
    limit: number;
    total: number;
  };
}

interface CategoriesResponse {
  success: boolean;
  data: Category[];
}

export default function ProductListPage() {
  const { t } = useTranslation('products');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category_id', categoryFilter);

      const res = await api<PaginatedResponse>(`/api/products?${params.toString()}`);
      setProducts(res.data);
      setTotal(res.meta.total);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api<CategoriesResponse>('/api/categories');
      const flat: Category[] = [];
      const flatten = (items: Array<Category & { children?: Category[] }>) => {
        for (const item of items) {
          flat.push({ id: item.id, name: item.name });
          if (item.children) flatten(item.children as Array<Category & { children?: Category[] }>);
        }
      };
      flatten(res.data as Array<Category & { children?: Category[] }>);
      setCategories(flat);
    } catch {
      // Categories are non-critical for product listing
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleDelete = async (product: Product) => {
    if (!window.confirm(t('confirmDelete'))) return;
    try {
      await api(`/api/products/${product.id}`, { method: 'DELETE' });
      fetchProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate product');
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value: string) => {
    setCategoryFilter(value);
    setPage(1);
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const items: React.ReactNode[] = [];

    items.push(
      <PaginationItem key="prev" disabled={page === 1}>
        <PaginationLink previous onClick={() => setPage(page - 1)} />
      </PaginationItem>,
    );

    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);

    for (let i = startPage; i <= endPage; i++) {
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
        <Col xs="auto">
          <Button color="primary" onClick={() => navigate('/products/new')}>
            {t('createProduct')}
          </Button>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col xs={12} md={6} className="mb-2">
          <InputGroup>
            <InputGroupText>{tc('common.search')}</InputGroupText>
            <Input
              type="text"
              placeholder={t('search')}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </InputGroup>
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Input
            type="select"
            value={categoryFilter}
            onChange={(e) => handleCategoryChange(e.target.value)}
          >
            <option value="">{t('category')} - {tc('common.search')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Input>
        </Col>
        <Col xs={6} md={3} className="mb-2 text-end">
          <small className="text-muted">
            {total} {t('title').toLowerCase()}
          </small>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : products.length === 0 ? (
        <Alert color="info">{t('noProducts')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{t('name')}</th>
                <th>{t('sku')}</th>
                <th>{t('sellingPrice')}</th>
                <th>{t('taxRate')}</th>
                <th>{t('category')}</th>
                <th>{t('stock')}</th>
                <th>{t('active')}</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <Link to={`/products/${product.id}/edit`}>{product.name}</Link>
                  </td>
                  <td>{product.sku}</td>
                  <td>{product.selling_price.toFixed(2)}</td>
                  <td>{product.tax_rate}%</td>
                  <td>{product.category?.name ?? '-'}</td>
                  <td>
                    {product.stock_quantity <= product.low_stock_threshold ? (
                      <Badge color="danger">{product.stock_quantity}</Badge>
                    ) : (
                      <Badge color="success">{product.stock_quantity}</Badge>
                    )}
                  </td>
                  <td>
                    {product.is_active ? (
                      <Badge color="success">{t('active')}</Badge>
                    ) : (
                      <Badge color="secondary">{t('inactive')}</Badge>
                    )}
                  </td>
                  <td>
                    <Button
                      color="primary"
                      size="sm"
                      className="me-1"
                      onClick={() => navigate(`/products/${product.id}/edit`)}
                    >
                      {tc('common.edit')}
                    </Button>
                    <Button
                      color="link"
                      size="sm"
                      className="me-1"
                      onClick={() => navigate(`/products/${product.id}/variants`)}
                    >
                      {t('variants')}
                    </Button>
                    {product.is_active && (
                      <Button
                        color="danger"
                        size="sm"
                        outline
                        onClick={() => handleDelete(product)}
                      >
                        {tc('common.delete')}
                      </Button>
                    )}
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
