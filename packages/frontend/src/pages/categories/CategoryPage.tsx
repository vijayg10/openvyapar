import React, { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Container,
  Row,
  Col,
  Button,
  Badge,
  Spinner,
  Alert,
  Card,
  CardBody,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Form,
  FormGroup,
  Label,
  Input,
  ListGroup,
  ListGroupItem,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface Category {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  product_count: number;
  children: Category[];
}

interface CategoryFormData {
  name: string;
  parent_id: string;
  sort_order: string;
}

export default function CategoryPage() {
  const { t } = useTranslation('products');
  const { t: tc } = useTranslation('common');

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    parent_id: '',
    sort_order: '0',
  });

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: Category[] }>('/api/categories');
      setCategories(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const flattenCategories = (items: Category[], prefix = ''): Array<{ id: string; name: string }> => {
    const flat: Array<{ id: string; name: string }> = [];
    for (const cat of items) {
      const displayName = prefix ? `${prefix} > ${cat.name}` : cat.name;
      flat.push({ id: cat.id, name: displayName });
      if (cat.children.length > 0) {
        flat.push(...flattenCategories(cat.children, displayName));
      }
    }
    return flat;
  };

  const openCreateModal = (parentId?: string) => {
    setEditingCategory(null);
    setFormData({ name: '', parent_id: parentId ?? '', sort_order: '0' });
    setModalOpen(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      parent_id: category.parent_id ?? '',
      sort_order: String(category.sort_order),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const body = {
      name: formData.name,
      parent_id: formData.parent_id || null,
      sort_order: parseInt(formData.sort_order, 10),
    };

    try {
      if (editingCategory) {
        await api(`/api/categories/${editingCategory.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await api('/api/categories', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      setSuccess(tc('common.save'));
      fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category');
    }
  };

  const handleDelete = async (category: Category) => {
    if (!window.confirm(`${tc('common.delete')} "${category.name}"?`)) return;
    setError('');
    try {
      await api(`/api/categories/${category.id}`, { method: 'DELETE' });
      fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category');
    }
  };

  const renderCategoryTree = (items: Category[], depth = 0) => {
    return items.map((category) => (
      <React.Fragment key={category.id}>
        <ListGroupItem
          className="d-flex flex-wrap justify-content-between align-items-center gap-1"
          style={{ paddingLeft: `${1 + depth * 1.5}rem` }}
        >
          <div>
            <span className="fw-semibold">{category.name}</span>
            <Badge color="info" pill className="ms-2">
              {category.product_count}
            </Badge>
          </div>
          <div className="d-flex gap-1">
            <Button
              color="primary"
              size="sm"
              onClick={() => openEditModal(category)}
            >
              {tc('common.edit')}
            </Button>
            <Button
              color="success"
              size="sm"
              outline
              onClick={() => openCreateModal(category.id)}
            >
              {tc('common.create')}
            </Button>
            <Button
              color="danger"
              size="sm"
              outline
              onClick={() => handleDelete(category)}
            >
              {tc('common.delete')}
            </Button>
          </div>
        </ListGroupItem>
        {category.children.length > 0 && renderCategoryTree(category.children, depth + 1)}
      </React.Fragment>
    ));
  };

  const flatCategories = flattenCategories(categories);

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{t('category')}</h2>
        </Col>
        <Col xs="auto">
          <Button color="primary" onClick={() => openCreateModal()}>
            {tc('common.create')}
          </Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : categories.length === 0 ? (
        <Alert color="info">{tc('common.noResults')}</Alert>
      ) : (
        <Card>
          <CardBody className="p-0">
            <ListGroup flush>{renderCategoryTree(categories)}</ListGroup>
          </CardBody>
        </Card>
      )}

      {/* Create/Edit Modal */}
      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)}>
        <ModalHeader toggle={() => setModalOpen(false)}>
          {editingCategory ? tc('common.edit') : tc('common.create')} - {t('category')}
        </ModalHeader>
        <ModalBody>
          <Form onSubmit={handleSubmit} id="category-form">
            <FormGroup>
              <Label for="cat-name">{t('name')}</Label>
              <Input
                id="cat-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label for="cat-parent">{t('category')}</Label>
              <Input
                id="cat-parent"
                type="select"
                value={formData.parent_id}
                onChange={(e) => setFormData({ ...formData, parent_id: e.target.value })}
              >
                <option value="">--</option>
                {flatCategories
                  .filter((c) => c.id !== editingCategory?.id)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
              </Input>
            </FormGroup>
            <FormGroup>
              <Label for="cat-sort">Sort Order</Label>
              <Input
                id="cat-sort"
                type="number"
                min="0"
                value={formData.sort_order}
                onChange={(e) => setFormData({ ...formData, sort_order: e.target.value })}
              />
            </FormGroup>
          </Form>
        </ModalBody>
        <ModalFooter>
          <Button color="primary" type="submit" form="category-form">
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
