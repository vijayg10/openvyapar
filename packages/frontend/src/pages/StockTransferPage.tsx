import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Card,
  CardBody,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Spinner,
  Alert,
  ListGroup,
  ListGroupItem,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface Branch {
  id: number;
  code: string;
  name: string;
}

interface ProductSearchResult {
  id: number;
  name: string;
  sku: string;
  current_stock: number;
}

interface TransferResult {
  source_stock: number;
  destination_stock: number;
}

export default function StockTransferPage() {
  const { t } = useTranslation('common');
  const { t: tc } = useTranslation('common');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [sourceBranchId, setSourceBranchId] = useState('');
  const [destinationBranchId, setDestinationBranchId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productResults, setProductResults] = useState<ProductSearchResult[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductSearchResult | null>(null);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingBranches, setFetchingBranches] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<TransferResult | null>(null);

  const fetchBranches = useCallback(async () => {
    setFetchingBranches(true);
    try {
      const res = await api<{ success: boolean; data: Branch[] }>('/api/branches');
      setBranches(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load branches');
    } finally {
      setFetchingBranches(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const handleProductSearch = useCallback(async (query: string) => {
    if (query.length < 2) {
      setProductResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api<{ success: boolean; data: ProductSearchResult[] }>(
        `/api/products?search=${encodeURIComponent(query)}`
      );
      setProductResults(res.data);
    } catch {
      setProductResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleProductSearch(productSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [productSearch, handleProductSearch]);

  const handleSelectProduct = (product: ProductSearchResult) => {
    setSelectedProduct(product);
    setProductSearch(product.name);
    setProductResults([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    setLoading(true);
    setError('');
    setSuccess(null);
    try {
      const res = await api<{ success: boolean; data: TransferResult }>('/api/stock-transfers', {
        method: 'POST',
        body: JSON.stringify({
          source_branch_id: Number(sourceBranchId),
          destination_branch_id: Number(destinationBranchId),
          product_id: selectedProduct.id,
          quantity: Number(quantity),
          reason,
        }),
      });
      setSuccess(res.data);
      setSelectedProduct(null);
      setProductSearch('');
      setQuantity('');
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create transfer');
    } finally {
      setLoading(false);
    }
  };

  if (fetchingBranches) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container className="py-3" style={{ maxWidth: 600 }}>
      <h2 className="mb-4">{t('stockTransfers.createTransfer')}</h2>

      {error && <Alert color="danger">{error}</Alert>}
      {success && (
        <Alert color="success">
          {t('stockTransfers.transferSuccess')}
          <br />
          {t('stockTransfers.sourceStock')}: {success.source_stock} | {t('stockTransfers.destinationStock')}: {success.destination_stock}
        </Alert>
      )}

      <Card>
        <CardBody>
          <Form onSubmit={handleSubmit}>
            <FormGroup>
              <Label for="sourceBranch">{t('stockTransfers.sourceBranch')}</Label>
              <Input
                id="sourceBranch"
                type="select"
                value={sourceBranchId}
                onChange={(e) => setSourceBranchId(e.target.value)}
                required
              >
                <option value="">{t('stockTransfers.selectBranch')}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </Input>
            </FormGroup>

            <FormGroup>
              <Label for="destinationBranch">{t('stockTransfers.destinationBranch')}</Label>
              <Input
                id="destinationBranch"
                type="select"
                value={destinationBranchId}
                onChange={(e) => setDestinationBranchId(e.target.value)}
                required
              >
                <option value="">{t('stockTransfers.selectBranch')}</option>
                {branches
                  .filter((b) => String(b.id) !== sourceBranchId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
              </Input>
            </FormGroup>

            <FormGroup>
              <Label for="productSearch">{t('stockTransfers.product')}</Label>
              <Input
                id="productSearch"
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value);
                  setSelectedProduct(null);
                }}
                placeholder={t('stockTransfers.searchProduct')}
                required
              />
              {searching && <Spinner size="sm" className="mt-1" />}
              {productResults.length > 0 && !selectedProduct && (
                <ListGroup className="mt-1" style={{ position: 'absolute', zIndex: 10, width: '90%' }}>
                  {productResults.map((p) => (
                    <ListGroupItem
                      key={p.id}
                      action
                      onClick={() => handleSelectProduct(p)}
                      style={{ cursor: 'pointer' }}
                    >
                      {p.name} ({p.sku}) - {t('stockTransfers.stock')}: {p.current_stock}
                    </ListGroupItem>
                  ))}
                </ListGroup>
              )}
              {selectedProduct && (
                <small className="text-muted">
                  {t('stockTransfers.selected')}: {selectedProduct.name} ({selectedProduct.sku})
                </small>
              )}
            </FormGroup>

            <FormGroup>
              <Label for="quantity">{t('stockTransfers.quantity')}</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                placeholder={t('stockTransfers.quantityPlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="reason">{t('stockTransfers.reason')}</Label>
              <Input
                id="reason"
                type="textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('stockTransfers.reasonPlaceholder')}
              />
            </FormGroup>

            <Button type="submit" color="primary" disabled={loading || !selectedProduct}>
              {loading ? <Spinner size="sm" /> : t('stockTransfers.submitTransfer')}
            </Button>
          </Form>
        </CardBody>
      </Card>
    </Container>
  );
}
