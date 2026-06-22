import React, { useState, useEffect, useCallback, type FormEvent } from 'react';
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
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Form,
  FormGroup,
  Label,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';

interface InventoryItem {
  product_id: string;
  product_name: string;
  sku: string;
  variant_id: string | null;
  variant_name: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  last_updated_at: string;
}

interface Category {
  id: string;
  name: string;
  children?: Category[];
}

interface PaginatedResponse {
  success: boolean;
  data: InventoryItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
  };
}

export default function InventoryPage() {
  const { t } = useTranslation('inventory');
  const { t: tp } = useTranslation('products');
  const { t: tc } = useTranslation('common');

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  // Adjust stock modal state
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [newQuantity, setNewQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category_id', categoryFilter);

      const res = await api<PaginatedResponse>(`/api/inventory?${params.toString()}`);
      setItems(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api<{ success: boolean; data: Category[] }>('/api/categories');
      const flat: Array<{ id: string; name: string }> = [];
      const flatten = (cats: Category[]) => {
        for (const cat of cats) {
          flat.push({ id: cat.id, name: cat.name });
          if (cat.children) flatten(cat.children);
        }
      };
      flatten(res.data);
      setCategories(flat);
    } catch {
      // Non-critical
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openAdjustModal = (item: InventoryItem) => {
    setAdjustItem(item);
    setNewQuantity(String(item.stock_quantity));
    setReason('');
    setAdjustModal(true);
  };

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    setAdjusting(true);
    setError('');

    try {
      await api(`/api/inventory/${adjustItem.product_id}/adjust`, {
        method: 'PUT',
        body: JSON.stringify({
          variant_id: adjustItem.variant_id,
          new_quantity: parseInt(newQuantity, 10),
          reason,
        }),
      });
      setAdjustModal(false);
      setSuccess(t('adjustSuccess'));
      fetchInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
    } finally {
      setAdjusting(false);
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
          <h2>{t('title')}</h2>
        </Col>
        <Col xs="auto">
          <Link to="/inventory/low-stock" className="btn btn-warning">
            {t('lowStockAlerts')}
          </Link>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col xs={12} md={6} className="mb-2">
          <InputGroup>
            <InputGroupText>{tc('common.search')}</InputGroupText>
            <Input
              type="text"
              placeholder={tp('search')}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </InputGroup>
        </Col>
        <Col xs={12} md={3} className="mb-2">
          <Input
            type="select"
            value={categoryFilter}
            onChange={(e) => handleCategoryChange(e.target.value)}
          >
            <option value="">{tp('category')} - {tc('common.search')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Input>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : items.length === 0 ? (
        <Alert color="info">{tc('common.noResults')}</Alert>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>{tp('name')}</th>
                <th>{tp('sku')}</th>
                <th>{tp('variants')}</th>
                <th>{t('currentStock')}</th>
                <th>{t('threshold')}</th>
                <th>{tp('active')}</th>
                <th>{t('lastUpdated')}</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const key = `${item.product_id}-${item.variant_id ?? 'base'}`;
                return (
                  <tr key={key}>
                    <td>
                      <Link to={`/products/${item.product_id}/edit`}>{item.product_name}</Link>
                    </td>
                    <td>{item.sku}</td>
                    <td>{item.variant_name ?? '-'}</td>
                    <td>
                      {item.is_low_stock ? (
                        <Badge color="danger">{item.stock_quantity}</Badge>
                      ) : (
                        <Badge color="success">{item.stock_quantity}</Badge>
                      )}
                    </td>
                    <td>{item.low_stock_threshold}</td>
                    <td>
                      {item.is_low_stock ? (
                        <Badge color="danger">{tp('lowStock')}</Badge>
                      ) : (
                        <Badge color="success">{tp('active')}</Badge>
                      )}
                    </td>
                    <td>{new Date(item.last_updated_at).toLocaleDateString()}</td>
                    <td>
                      <Button
                        color="primary"
                        size="sm"
                        onClick={() => openAdjustModal(item)}
                      >
                        {t('adjustStock')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {renderPagination()}
        </>
      )}

      {/* Adjust Stock Modal */}
      <Modal isOpen={adjustModal} toggle={() => setAdjustModal(false)}>
        <ModalHeader toggle={() => setAdjustModal(false)}>
          {t('adjustStock')} - {adjustItem?.product_name}
          {adjustItem?.variant_name ? ` (${adjustItem.variant_name})` : ''}
        </ModalHeader>
        <ModalBody>
          <Form onSubmit={handleAdjust} id="adjust-form">
            <FormGroup>
              <Label>{t('currentStock')}</Label>
              <Input type="text" value={adjustItem?.stock_quantity ?? ''} disabled />
            </FormGroup>
            <FormGroup>
              <Label for="new-quantity">{t('newQuantity')}</Label>
              <Input
                id="new-quantity"
                type="number"
                min="0"
                value={newQuantity}
                onChange={(e) => setNewQuantity(e.target.value)}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label for="reason">{t('reason')}</Label>
              <Input
                id="reason"
                type="textarea"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </FormGroup>
          </Form>
        </ModalBody>
        <ModalFooter>
          <Button color="primary" type="submit" form="adjust-form" disabled={adjusting}>
            {adjusting ? <Spinner size="sm" /> : tc('common.confirm')}
          </Button>
          <Button color="secondary" outline onClick={() => setAdjustModal(false)}>
            {tc('common.cancel')}
          </Button>
        </ModalFooter>
      </Modal>
    </Container>
  );
}
