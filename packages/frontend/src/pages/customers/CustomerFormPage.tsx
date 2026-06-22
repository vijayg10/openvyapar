import React, { useState, useEffect } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardHeader,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface CustomerFormData {
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  notes: string;
}

const emptyForm: CustomerFormData = {
  name: '',
  phone: '',
  email: '',
  address: '',
  gstin: '',
  notes: '',
};

export default function CustomerFormPage() {
  const { t } = useTranslation('customers');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState<CustomerFormData>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isEdit) {
      setLoading(true);
      api<{ success: boolean; data: CustomerFormData & { id: string } }>(`/api/customers/${id}`)
        .then((res) => {
          const { name, phone, email, address, gstin, notes } = res.data;
          setForm({
            name,
            phone,
            email: email ?? '',
            address: address ?? '',
            gstin: gstin ?? '',
            notes: notes ?? '',
          });
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load customer'))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit]);

  const handleChange = (field: keyof CustomerFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (isEdit) {
        await api(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await api('/api/customers', { method: 'POST', body: JSON.stringify(form) });
      }
      setSuccess(t('saveSuccess'));
      setTimeout(() => navigate('/customers'), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container className="py-3">
      <Row className="mb-3">
        <Col>
          <Button color="link" className="p-0" onClick={() => navigate('/customers')}>
            {tc('common.back')}
          </Button>
        </Col>
      </Row>

      <Card>
        <CardHeader>
          <h4>{isEdit ? tc('common.edit') : t('createCustomer')}</h4>
        </CardHeader>
        <CardBody>
          {error && <Alert color="danger">{error}</Alert>}
          {success && <Alert color="success">{success}</Alert>}

          <Form onSubmit={handleSubmit}>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('name')} *</Label>
                  <Input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('phone')} *</Label>
                  <Input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('email')}</Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('gstin')}</Label>
                  <Input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => handleChange('gstin', e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>

            <FormGroup>
              <Label>{t('address')}</Label>
              <Input
                type="textarea"
                value={form.address}
                onChange={(e) => handleChange('address', e.target.value)}
              />
            </FormGroup>

            <FormGroup>
              <Label>{t('notes')}</Label>
              <Input
                type="textarea"
                value={form.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
              />
            </FormGroup>

            <div className="d-flex gap-2">
              <Button color="primary" type="submit" disabled={saving}>
                {saving ? <Spinner size="sm" /> : tc('common.save')}
              </Button>
              <Button color="secondary" onClick={() => navigate('/customers')}>
                {tc('common.cancel')}
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
    </Container>
  );
}
