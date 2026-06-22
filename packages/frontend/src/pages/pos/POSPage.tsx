import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Input,
  Button,
  Table,
  Card,
  CardBody,
  CardHeader,
  Spinner,
  Alert,
  InputGroup,
  InputGroupText,
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch, faMinus, faPlus, faTrash, faShoppingCart } from '@fortawesome/free-solid-svg-icons';
import { api } from '../../services/api';
import { CartProvider, useCart } from '../../context/CartContext';
import PaymentModal from '../../components/pos/PaymentModal';
import CustomerSelector from '../../components/pos/CustomerSelector';
import HeldSales from '../../components/pos/HeldSales';

interface ProductSearchResult {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  selling_price: number;
  tax_rate: number;
  stock_quantity: number;
  thumbnail_url: string | null;
}

interface SearchResponse {
  success: boolean;
  data: ProductSearchResult[];
}

function POSContent() {
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const {
    items,
    addItem,
    removeItem,
    updateQuantity,
    setCustomer,
    setDiscount,
    clearCart,
    subtotal,
    taxTotal,
    total,
    discount,
    customerId,
  } = useCart();

  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<ProductSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const [discountInput, setDiscountInput] = useState('0');

  const searchProducts = useCallback(async (query: string) => {
    if (!query.trim()) {
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ search: query, limit: '20' });
      const res = await api<SearchResponse>(`/api/products?${params.toString()}`);
      setProducts(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      searchProducts(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, searchProducts]);

  const handleAddProduct = (product: ProductSearchResult) => {
    addItem({
      productId: product.id,
      variantId: null,
      name: product.name,
      unitPrice: product.selling_price,
      taxRate: product.tax_rate,
    });
  };

  const isInCart = (productId: string) => {
    return items.some((item) => item.productId === productId);
  };

  const handleDiscountChange = (value: string) => {
    setDiscountInput(value);
    const num = parseFloat(value);
    if (!isNaN(num) && num >= 0) {
      setDiscount(num);
    }
  };

  const handlePaymentSuccess = () => {
    setPaymentOpen(false);
    clearCart();
    setSearch('');
    setDiscountInput('0');
    setProducts([]);
  };

  return (
    <Container fluid className="py-2 py-md-3 pos-container">
      <Row className="h-100 flex-column flex-md-row">
        {/* Left: Product Search & Grid */}
        <Col md={7} lg={8} className="d-flex flex-column mb-3 mb-md-0" style={{ minHeight: 0 }}>
          <InputGroup className="mb-3">
            <InputGroupText className="bg-white">
              <FontAwesomeIcon icon={faSearch} className="text-muted" />
            </InputGroupText>
            <Input
              type="text"
              placeholder={tc('common.search') + '...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              className="border-start-0"
            />
          </InputGroup>

          {error && <Alert color="danger">{error}</Alert>}

          <div className="flex-grow-1 overflow-auto">
            {loading ? (
              <div className="text-center py-5">
                <Spinner />
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <FontAwesomeIcon icon={faShoppingCart} size="3x" className="mb-3 opacity-25" />
                <p>{tc('common.noResults')}</p>
              </div>
            ) : (
              <Row className="g-2 g-md-3">
                {products.map((product) => {
                  const inCart = isInCart(product.id);
                  return (
                    <Col xs={6} sm={4} md={6} lg={4} xl={3} key={product.id}>
                      <Card
                        className={`h-100 pos-product-card${inCart ? ' border-primary' : ''}`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleAddProduct(product)}
                      >
                        <div className="pos-product-img bg-light d-flex align-items-center justify-content-center">
                          {product.thumbnail_url ? (
                            <img
                              src={product.thumbnail_url}
                              alt={product.name}
                              className="img-fluid"
                              style={{ maxHeight: 80, objectFit: 'contain' }}
                            />
                          ) : (
                            <div className="text-muted opacity-25" style={{ fontSize: 40 }}>
                              <FontAwesomeIcon icon={faShoppingCart} />
                            </div>
                          )}
                          {inCart && (
                            <span className="pos-product-check">
                              <Badge color="primary" pill className="px-2">
                                {items.find((i) => i.productId === product.id)?.quantity}
                              </Badge>
                            </span>
                          )}
                        </div>
                        <CardBody className="p-2">
                          <div className="text-muted small mb-1">{product.sku}</div>
                          <h6 className="fs-13 fw-bold mb-1 text-truncate">{product.name}</h6>
                          <div className="d-flex align-items-center justify-content-between">
                            <span className="fw-bold text-primary">{product.selling_price.toFixed(2)}</span>
                            <Badge
                              color={product.stock_quantity > 0 ? 'success' : 'danger'}
                              className="ms-1"
                              pill
                            >
                              {product.stock_quantity}
                            </Badge>
                          </div>
                        </CardBody>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </div>
        </Col>

        {/* Right: Cart */}
        <Col md={5} lg={4} className="d-flex flex-column" style={{ minHeight: 0 }}>
          <Card className="flex-grow-1 d-flex flex-column">
            <CardHeader className="d-flex justify-content-between align-items-center">
              <strong>
                <FontAwesomeIcon icon={faShoppingCart} className="me-2" />
                {t('title')}
                {items.length > 0 && (
                  <Badge color="primary" pill className="ms-2">{items.length}</Badge>
                )}
              </strong>
              <div className="d-flex gap-1">
                <Button color="warning" size="sm" onClick={() => setHeldOpen(true)}>
                  {t('heldSales')}
                </Button>
                <Button color="outline-secondary" size="sm" onClick={() => clearCart()}>
                  {tc('common.cancel')}
                </Button>
              </div>
            </CardHeader>
            <CardBody className="flex-grow-1 overflow-auto p-0">
              {items.length === 0 ? (
                <div className="text-center text-muted py-5">
                  <FontAwesomeIcon icon={faShoppingCart} size="2x" className="mb-2 opacity-25" />
                  <p className="mb-0">{t('noSales')}</p>
                </div>
              ) : (
                <Table size="sm" className="mb-0" borderless>
                  <tbody>
                    {items.map((item) => (
                      <tr key={`${item.productId}-${item.variantId}`} className="border-bottom">
                        <td className="ps-3 py-2">
                          <div className="fw-bold small">{item.name}</div>
                          <div className="d-flex align-items-center mt-1 gap-1">
                            <Button
                              color="outline-secondary"
                              size="sm"
                              className="btn-icon"
                              style={{ width: 28, height: 28, padding: 0 }}
                              onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
                            >
                              <FontAwesomeIcon icon={faMinus} size="xs" />
                            </Button>
                            <span className="mx-1 fw-bold" style={{ minWidth: 20, textAlign: 'center' }}>{item.quantity}</span>
                            <Button
                              color="outline-secondary"
                              size="sm"
                              className="btn-icon"
                              style={{ width: 28, height: 28, padding: 0 }}
                              onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
                            >
                              <FontAwesomeIcon icon={faPlus} size="xs" />
                            </Button>
                            <span className="ms-2 text-muted small">x {item.unitPrice.toFixed(2)}</span>
                          </div>
                        </td>
                        <td className="text-end align-middle fw-bold pe-2">
                          {(item.unitPrice * item.quantity).toFixed(2)}
                        </td>
                        <td className="align-middle pe-3" style={{ width: 36 }}>
                          <Button
                            color="link"
                            size="sm"
                            className="text-danger p-0"
                            onClick={() => removeItem(item.productId, item.variantId)}
                          >
                            <FontAwesomeIcon icon={faTrash} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>

            <div className="border-top p-3">
              <CustomerSelector
                customerId={customerId}
                onSelect={(id) => setCustomer(id)}
              />

              <Row className="mb-2 mt-2 align-items-center">
                <Col xs={6}>
                  <small className="text-muted fw-semibold">{t('discount')}</small>
                </Col>
                <Col xs={6}>
                  <Input
                    type="number"
                    bsSize="sm"
                    value={discountInput}
                    min={0}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                  />
                </Col>
              </Row>

              <div className="bg-light rounded p-2 mb-3">
                <div className="d-flex justify-content-between small">
                  <span className="text-muted">{t('subtotal')}</span>
                  <span>{subtotal.toFixed(2)}</span>
                </div>
                <div className="d-flex justify-content-between small">
                  <span className="text-muted">{t('tax')}</span>
                  <span>{taxTotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="d-flex justify-content-between small text-danger">
                    <span>{t('discount')}</span>
                    <span>-{discount.toFixed(2)}</span>
                  </div>
                )}
                <hr className="my-1" />
                <div className="d-flex justify-content-between">
                  <strong className="fs-5">{t('total')}</strong>
                  <strong className="fs-5 text-primary">{total.toFixed(2)}</strong>
                </div>
              </div>

              <Button
                color="primary"
                block
                size="lg"
                disabled={items.length === 0}
                onClick={() => setPaymentOpen(true)}
              >
                {t('createSale')}
              </Button>
            </div>
          </Card>
        </Col>
      </Row>

      <PaymentModal
        isOpen={paymentOpen}
        toggle={() => setPaymentOpen(false)}
        total={total}
        onSuccess={handlePaymentSuccess}
      />

      <HeldSales isOpen={heldOpen} toggle={() => setHeldOpen(false)} />
    </Container>
  );
}

export default function POSPage() {
  return (
    <CartProvider>
      <POSContent />
    </CartProvider>
  );
}
