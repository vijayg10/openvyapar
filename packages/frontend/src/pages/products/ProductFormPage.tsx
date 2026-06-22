import React, { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Container,
  Row,
  Col,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Card,
  CardBody,
  CardHeader,
  Spinner,
  Alert,
  Table,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';

interface Category {
  id: string;
  name: string;
  children?: Category[];
}

interface Variant {
  id?: string;
  name: string;
  sku: string;
  barcode?: string;
  selling_price: number;
  cost_price: number;
  initial_stock: number;
  stock_quantity?: number;
  is_active?: boolean;
}

interface ProductDetail {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  hsn_code: string;
  selling_price: number;
  cost_price: number;
  tax_rate: number;
  tax_inclusive: boolean;
  description: string | null;
  low_stock_threshold: number;
  is_active: boolean;
  category: { id: string; name: string } | null;
  variants: Array<{
    id: string;
    name: string;
    sku: string;
    barcode: string | null;
    selling_price: number;
    cost_price: number;
    stock_quantity: number;
    is_active: boolean;
  }>;
  images: Array<{
    id: string;
    url: string;
    thumbnail_url: string;
    is_primary: boolean;
    sort_order: number;
  }>;
}

interface FormData {
  name: string;
  sku: string;
  barcode: string;
  hsn_code: string;
  selling_price: string;
  cost_price: string;
  tax_rate: string;
  category_id: string;
  description: string;
  tax_inclusive: boolean;
  low_stock_threshold: string;
}

const TAX_RATES = ['0', '5', '12', '18', '28'];

export default function ProductFormPage() {
  const { t } = useTranslation('products');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [formData, setFormData] = useState<FormData>({
    name: '',
    sku: '',
    barcode: '',
    hsn_code: '',
    selling_price: '',
    cost_price: '',
    tax_rate: '18',
    category_id: '',
    description: '',
    tax_inclusive: false,
    low_stock_threshold: '10',
  });

  const [variants, setVariants] = useState<Variant[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [existingImages, setExistingImages] = useState<ProductDetail['images']>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const flattenCategories = (items: Category[]): Array<{ id: string; name: string }> => {
    const flat: Array<{ id: string; name: string }> = [];
    const recurse = (cats: Category[], prefix = '') => {
      for (const cat of cats) {
        flat.push({ id: cat.id, name: prefix ? `${prefix} > ${cat.name}` : cat.name });
        if (cat.children) recurse(cat.children, prefix ? `${prefix} > ${cat.name}` : cat.name);
      }
    };
    recurse(items);
    return flat;
  };

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api<{ success: boolean; data: Category[] }>('/api/categories');
      setCategories(res.data);
    } catch {
      // Non-critical
    }
  }, []);

  const fetchProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api<{ success: boolean; data: ProductDetail }>(`/api/products/${id}`);
      const p = res.data;
      setFormData({
        name: p.name,
        sku: p.sku,
        barcode: p.barcode ?? '',
        hsn_code: p.hsn_code,
        selling_price: String(p.selling_price),
        cost_price: String(p.cost_price),
        tax_rate: String(p.tax_rate),
        category_id: p.category?.id ?? '',
        description: p.description ?? '',
        tax_inclusive: p.tax_inclusive,
        low_stock_threshold: String(p.low_stock_threshold),
      });
      setVariants(
        p.variants.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          barcode: v.barcode ?? '',
          selling_price: v.selling_price,
          cost_price: v.cost_price,
          initial_stock: v.stock_quantity,
          stock_quantity: v.stock_quantity,
          is_active: v.is_active,
        })),
      );
      setExistingImages(p.images);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load product');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCategories();
    fetchProduct();
  }, [fetchCategories, fetchProduct]);

  const handleFieldChange = (field: keyof FormData, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      { name: '', sku: '', barcode: '', selling_price: 0, cost_price: 0, initial_stock: 0 },
    ]);
  };

  const removeVariant = (index: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: keyof Variant, value: string | number) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const body: Record<string, unknown> = {
        name: formData.name,
        sku: formData.sku,
        barcode: formData.barcode || null,
        hsn_code: formData.hsn_code,
        selling_price: parseFloat(formData.selling_price),
        cost_price: parseFloat(formData.cost_price),
        tax_rate: parseFloat(formData.tax_rate),
        category_id: formData.category_id || null,
        description: formData.description || null,
        tax_inclusive: formData.tax_inclusive,
        low_stock_threshold: parseInt(formData.low_stock_threshold, 10),
      };

      if (!isEdit && variants.length > 0) {
        body.variants = variants.map((v) => ({
          name: v.name,
          sku: v.sku,
          barcode: v.barcode || null,
          selling_price: Number(v.selling_price),
          cost_price: Number(v.cost_price),
          initial_stock: Number(v.initial_stock),
        }));
      }

      let productId = id;

      if (isEdit) {
        await api(`/api/products/${id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        const res = await api<{ success: boolean; data: { id: string } }>('/api/products', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        productId = res.data.id;
      }

      // Upload images if selected
      if (imageFiles && imageFiles.length > 0 && productId) {
        const formDataObj = new FormData();
        for (let i = 0; i < imageFiles.length; i++) {
          formDataObj.append('images', imageFiles[i]);
        }
        await api(`/api/products/${productId}/images`, {
          method: 'POST',
          headers: {}, // Let browser set Content-Type for multipart
          body: formDataObj as unknown as BodyInit,
        });
      }

      setSuccess(t('saveSuccess'));
      if (!isEdit && productId) {
        navigate(`/products/${productId}/edit`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const flatCategories = flattenCategories(categories);

  if (loading) {
    return (
      <Container className="py-3 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{isEdit ? t('editProduct') : t('createProduct')}</h2>
        </Col>
        <Col xs="auto">
          <Button color="secondary" outline onClick={() => navigate('/products')}>
            {tc('common.back')}
          </Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      <Form onSubmit={handleSubmit}>
        <Card className="mb-3">
          <CardBody>
            <Row>
              <Col xs={12} md={6}>
                <FormGroup>
                  <Label for="name">{t('name')}</Label>
                  <Input
                    id="name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="sku">{t('sku')}</Label>
                  <Input
                    id="sku"
                    type="text"
                    value={formData.sku}
                    onChange={(e) => handleFieldChange('sku', e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="barcode">{t('barcode')}</Label>
                  <Input
                    id="barcode"
                    type="text"
                    value={formData.barcode}
                    onChange={(e) => handleFieldChange('barcode', e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>

            <Row>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="hsn_code">{t('hsnCode')}</Label>
                  <Input
                    id="hsn_code"
                    type="text"
                    value={formData.hsn_code}
                    onChange={(e) => handleFieldChange('hsn_code', e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="selling_price">{t('sellingPrice')}</Label>
                  <Input
                    id="selling_price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.selling_price}
                    onChange={(e) => handleFieldChange('selling_price', e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="cost_price">{t('costPrice')}</Label>
                  <Input
                    id="cost_price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.cost_price}
                    onChange={(e) => handleFieldChange('cost_price', e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={3}>
                <FormGroup>
                  <Label for="tax_rate">{t('taxRate')}</Label>
                  <Input
                    id="tax_rate"
                    type="select"
                    value={formData.tax_rate}
                    onChange={(e) => handleFieldChange('tax_rate', e.target.value)}
                    required
                  >
                    {TAX_RATES.map((rate) => (
                      <option key={rate} value={rate}>
                        {rate}%
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
            </Row>

            <Row>
              <Col xs={12} md={4}>
                <FormGroup>
                  <Label for="category_id">{t('category')}</Label>
                  <Input
                    id="category_id"
                    type="select"
                    value={formData.category_id}
                    onChange={(e) => handleFieldChange('category_id', e.target.value)}
                  >
                    <option value="">--</option>
                    {flatCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col xs={6} md={2}>
                <FormGroup>
                  <Label for="low_stock_threshold">{t('lowStock')}</Label>
                  <Input
                    id="low_stock_threshold"
                    type="number"
                    min="0"
                    value={formData.low_stock_threshold}
                    onChange={(e) => handleFieldChange('low_stock_threshold', e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col xs={6} md={2}>
                <FormGroup check className="mt-md-4 pt-md-2">
                  <Label check>
                    <Input
                      type="checkbox"
                      checked={formData.tax_inclusive}
                      onChange={(e) => handleFieldChange('tax_inclusive', e.target.checked)}
                    />{' '}
                    {t('taxInclusive')}
                  </Label>
                </FormGroup>
              </Col>
              <Col xs={12} md={4}>
                <FormGroup>
                  <Label for="description">{t('description')}</Label>
                  <Input
                    id="description"
                    type="textarea"
                    rows={1}
                    value={formData.description}
                    onChange={(e) => handleFieldChange('description', e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Variants Section */}
        <Card className="mb-3">
          <CardHeader className="d-flex justify-content-between align-items-center">
            <span>{t('variants')}</span>
            {!isEdit && (
              <Button color="primary" size="sm" type="button" onClick={addVariant}>
                {t('addVariant')}
              </Button>
            )}
          </CardHeader>
          <CardBody>
            {variants.length === 0 ? (
              <p className="text-muted mb-0">
                {isEdit
                  ? t('variants') + ' - ' + tc('common.noResults')
                  : t('addVariant')}
              </p>
            ) : (
              <Table responsive size="sm">
                <thead>
                  <tr>
                    <th>{t('name')}</th>
                    <th>{t('sku')}</th>
                    <th>{t('sellingPrice')}</th>
                    <th>{t('costPrice')}</th>
                    <th>{t('stock')}</th>
                    <th>{tc('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((variant, idx) => (
                    <tr key={variant.id ?? idx}>
                      <td>
                        <Input
                          bsSize="sm"
                          type="text"
                          value={variant.name}
                          onChange={(e) => updateVariant(idx, 'name', e.target.value)}
                          required
                          disabled={isEdit}
                        />
                      </td>
                      <td>
                        <Input
                          bsSize="sm"
                          type="text"
                          value={variant.sku}
                          onChange={(e) => updateVariant(idx, 'sku', e.target.value)}
                          required
                          disabled={isEdit}
                        />
                      </td>
                      <td>
                        <Input
                          bsSize="sm"
                          type="number"
                          step="0.01"
                          min="0"
                          value={variant.selling_price}
                          onChange={(e) => updateVariant(idx, 'selling_price', e.target.value)}
                          disabled={isEdit}
                        />
                      </td>
                      <td>
                        <Input
                          bsSize="sm"
                          type="number"
                          step="0.01"
                          min="0"
                          value={variant.cost_price}
                          onChange={(e) => updateVariant(idx, 'cost_price', e.target.value)}
                          disabled={isEdit}
                        />
                      </td>
                      <td>
                        <Input
                          bsSize="sm"
                          type="number"
                          min="0"
                          value={variant.initial_stock}
                          onChange={(e) => updateVariant(idx, 'initial_stock', e.target.value)}
                          disabled={isEdit}
                        />
                      </td>
                      <td>
                        {!isEdit && (
                          <Button
                            color="danger"
                            size="sm"
                            outline
                            type="button"
                            onClick={() => removeVariant(idx)}
                          >
                            {tc('common.delete')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>

        {/* Images Section */}
        <Card className="mb-3">
          <CardHeader>{t('images')}</CardHeader>
          <CardBody>
            {existingImages.length > 0 && (
              <Row className="mb-3">
                {existingImages.map((img) => (
                  <Col key={img.id} xs={3} className="mb-2">
                    <img
                      src={img.thumbnail_url}
                      alt=""
                      className="img-fluid rounded"
                      style={{ maxHeight: 120 }}
                    />
                  </Col>
                ))}
              </Row>
            )}
            <FormGroup>
              <Label for="images">{t('uploadImages')}</Label>
              <Input
                id="images"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFiles(e.target.files)}
              />
            </FormGroup>
          </CardBody>
        </Card>

        <div className="d-flex gap-2">
          <Button color="primary" type="submit" disabled={saving}>
            {saving ? <Spinner size="sm" /> : tc('common.save')}
          </Button>
          <Button color="secondary" outline type="button" onClick={() => navigate('/products')}>
            {tc('common.cancel')}
          </Button>
        </div>
      </Form>
    </Container>
  );
}
