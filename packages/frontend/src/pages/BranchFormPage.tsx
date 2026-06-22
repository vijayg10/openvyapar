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
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';

interface BranchFormData {
  code: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  state_code: string;
}

const emptyForm: BranchFormData = {
  code: '',
  name: '',
  address: '',
  phone: '',
  email: '',
  state_code: '',
};

export default function BranchFormPage() {
  const { t } = useTranslation('common');
  const tc = t;
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [form, setForm] = useState<BranchFormData>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');

  const fetchBranch = useCallback(async () => {
    if (!id) return;
    setFetching(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: BranchFormData }>(`/api/branches/${id}`);
      setForm(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load branch');
    } finally {
      setFetching(false);
    }
  }, [id]);

  useEffect(() => {
    if (isEdit) {
      fetchBranch();
    }
  }, [isEdit, fetchBranch]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'code') {
      setForm((prev) => ({ ...prev, [name]: value.toUpperCase() }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isEdit) {
        await api(`/api/branches/${id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await api('/api/branches', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      navigate('/branches');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branch');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container className="py-3" style={{ maxWidth: 600 }}>
      <h2 className="mb-4">{isEdit ? t('branches.editBranch') : t('branches.createBranch')}</h2>

      {error && <Alert color="danger">{error}</Alert>}

      <Card>
        <CardBody>
          <Form onSubmit={handleSubmit}>
            <FormGroup>
              <Label for="code">{t('branches.code')}</Label>
              <Input
                id="code"
                name="code"
                value={form.code}
                onChange={handleChange}
                readOnly={isEdit}
                required
                placeholder={t('branches.codePlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="name">{t('branches.name')}</Label>
              <Input
                id="name"
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                placeholder={t('branches.namePlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="address">{t('branches.address')}</Label>
              <Input
                id="address"
                name="address"
                type="textarea"
                value={form.address}
                onChange={handleChange}
                placeholder={t('branches.addressPlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="phone">{t('branches.phone')}</Label>
              <Input
                id="phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder={t('branches.phonePlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="email">{t('branches.email')}</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder={t('branches.emailPlaceholder')}
              />
            </FormGroup>

            <FormGroup>
              <Label for="state_code">{t('branches.stateCode')}</Label>
              <Input
                id="state_code"
                name="state_code"
                value={form.state_code}
                onChange={handleChange}
                placeholder={t('branches.stateCodePlaceholder')}
              />
            </FormGroup>

            <div className="d-flex gap-2">
              <Button type="submit" color="primary" disabled={loading}>
                {loading ? <Spinner size="sm" /> : isEdit ? tc('common.save') : tc('common.create')}
              </Button>
              <Button type="button" color="secondary" onClick={() => navigate('/branches')}>
                {tc('common.cancel')}
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
    </Container>
  );
}
