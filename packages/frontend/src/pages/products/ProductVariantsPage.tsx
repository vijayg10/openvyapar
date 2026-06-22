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
  Input,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Form,
  FormGroup,
  Label,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';

interface Variant {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  selling_price: number;
  cost_price: number;
  stock_quantity: number;
  is_active: boolean;
}

interface ProductDetail {
  id: string;
  name: string;
  sku: string;
  variants: Variant[];
}

interface NewVariant {
  name: string;
  sku: string;
  barcode: string;
  selling_price: string;
  cost_price: string;
  initial_stock: string;
}

export default function ProductVariantsPage() {
  const { t } = useTranslation('products');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<Record<number, Partial<Variant>>>({});

  const [newVariant, setNewVariant] = useState<NewVariant>({
    name: '',
    sku: '',
    barcode: '',
    selling_price: '',
    cost_price: '',
    initial_stock: '0',
  });

  const fetchProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: ProductDetail }>(`/api/products/${id}`);
      setProduct(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load product');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  const startEdit = (index: number, variant: Variant) => {
    setEditingIndex(index);
    setEditValues({
      ...editValues,
      [index]: {
        name: variant.name,
        sku: variant.sku,
        barcode: variant.barcode,
        selling_price: variant.selling_price,
        cost_price: variant.cost_price,
      },
    });
  };

  const cancelEdit = () => {
    setEditingIndex(null);
  };

  const saveEdit = async (variant: Variant, index: number) => {
    const values = editValues[index];
    if (!values || !id) return;

    try {
      // Use product update endpoint - variants are part of the product
      // For inline editing, we update via the product endpoint
      await api(`/api/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(values),
      });
      setEditingIndex(null);
      setSuccess(t('saveSuccess'));
      fetchProduct();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update variant');
    }
  };

  const handleAddVariant = async () => {
    if (!id) return;
    setError('');
    try {
      // Variants are added via the product create endpoint
      // For existing products, we'd use a variant-specific endpoint if available
      // Falling back to product endpoint with variant data
      await api(`/api/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          variants: [
            ...(product?.variants ?? []),
            {
              name: newVariant.name,
              sku: newVariant.sku,
              barcode: newVariant.barcode || null,
              selling_price: parseFloat(newVariant.selling_price),
              cost_price: parseFloat(newVariant.cost_price),
              initial_stock: parseInt(newVariant.initial_stock, 10),
            },
          ],
        }),
      });
      setModalOpen(false);
      setNewVariant({
        name: '',
        sku: '',
        barcode: '',
        selling_price: '',
        cost_price: '',
        initial_stock: '0',
      });
      setSuccess(t('saveSuccess'));
      fetchProduct();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add variant');
    }
  };

  if (loading) {
    return (
      <Container className="py-3 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  if (!product) {
    return (
      <Container className="py-3">
        <Alert color="danger">{error || tc('common.noResults')}</Alert>
      </Container>
    );
  }

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>
            {t('variants')} - {product.name}
          </h2>
        </Col>
        <Col xs="auto">
          <Button color="primary" className="me-2" onClick={() => setModalOpen(true)}>
            {t('addVariant')}
          </Button>
          <Button color="secondary" outline onClick={() => navigate(`/products/${id}/edit`)}>
            {tc('common.back')}
          </Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      {product.variants.length === 0 ? (
        <Alert color="info">{tc('common.noResults')}</Alert>
      ) : (
        <Table responsive hover striped>
          <thead>
            <tr>
              <th>{t('name')}</th>
              <th>{t('sku')}</th>
              <th>{t('barcode')}</th>
              <th>{t('sellingPrice')}</th>
              <th>{t('stock')}</th>
              <th>{t('active')}</th>
              <th>{tc('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {product.variants.map((variant, index) => (
              <tr key={variant.id}>
                {editingIndex === index ? (
                  <>
                    <td>
                      <Input
                        bsSize="sm"
                        value={editValues[index]?.name ?? variant.name}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            [index]: { ...editValues[index], name: e.target.value },
                          })
                        }
                      />
                    </td>
                    <td>
                      <Input
                        bsSize="sm"
                        value={editValues[index]?.sku ?? variant.sku}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            [index]: { ...editValues[index], sku: e.target.value },
                          })
                        }
                      />
                    </td>
                    <td>
                      <Input
                        bsSize="sm"
                        value={editValues[index]?.barcode ?? variant.barcode ?? ''}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            [index]: { ...editValues[index], barcode: e.target.value },
                          })
                        }
                      />
                    </td>
                    <td>
                      <Input
                        bsSize="sm"
                        type="number"
                        step="0.01"
                        value={editValues[index]?.selling_price ?? variant.selling_price}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            [index]: { ...editValues[index], selling_price: parseFloat(e.target.value) },
                          })
                        }
                      />
                    </td>
                    <td>{variant.stock_quantity}</td>
                    <td>
                      {variant.is_active ? (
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
                        onClick={() => saveEdit(variant, index)}
                      >
                        {tc('common.save')}
                      </Button>
                      <Button color="secondary" size="sm" outline onClick={cancelEdit}>
                        {tc('common.cancel')}
                      </Button>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{variant.name}</td>
                    <td>{variant.sku}</td>
                    <td>{variant.barcode ?? '-'}</td>
                    <td>{variant.selling_price.toFixed(2)}</td>
                    <td>{variant.stock_quantity}</td>
                    <td>
                      {variant.is_active ? (
                        <Badge color="success">{t('active')}</Badge>
                      ) : (
                        <Badge color="secondary">{t('inactive')}</Badge>
                      )}
                    </td>
                    <td>
                      <Button
                        color="primary"
                        size="sm"
                        onClick={() => startEdit(index, variant)}
                      >
                        {tc('common.edit')}
                      </Button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {/* Add Variant Modal */}
      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)}>
        <ModalHeader toggle={() => setModalOpen(false)}>{t('addVariant')}</ModalHeader>
        <ModalBody>
          <Form>
            <FormGroup>
              <Label>{t('name')}</Label>
              <Input
                type="text"
                value={newVariant.name}
                onChange={(e) => setNewVariant({ ...newVariant, name: e.target.value })}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label>{t('sku')}</Label>
              <Input
                type="text"
                value={newVariant.sku}
                onChange={(e) => setNewVariant({ ...newVariant, sku: e.target.value })}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label>{t('barcode')}</Label>
              <Input
                type="text"
                value={newVariant.barcode}
                onChange={(e) => setNewVariant({ ...newVariant, barcode: e.target.value })}
              />
            </FormGroup>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('sellingPrice')}</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newVariant.selling_price}
                    onChange={(e) => setNewVariant({ ...newVariant, selling_price: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('costPrice')}</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newVariant.cost_price}
                    onChange={(e) => setNewVariant({ ...newVariant, cost_price: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
            </Row>
            <FormGroup>
              <Label>{t('stock')}</Label>
              <Input
                type="number"
                min="0"
                value={newVariant.initial_stock}
                onChange={(e) => setNewVariant({ ...newVariant, initial_stock: e.target.value })}
              />
            </FormGroup>
          </Form>
        </ModalBody>
        <ModalFooter>
          <Button color="primary" onClick={handleAddVariant}>
            {tc('common.save')}
          </Button>
          <Button color="secondary" outline onClick={() => setModalOpen(false)}>
            {tc('common.cancel')}
          </Button>
        </ModalFooter>
      </Modal>
    </Container>
  );
}
