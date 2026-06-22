import React, { useEffect, useState, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Input,
  InputGroup,
  Button,
  Badge,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface TenantRow {
  id: string;
  business_name: string;
  gstin: string | null;
  subscription_status: string;
  owner: { id: string; name: string; phone: string } | null;
  stats: { transaction_count: number; total_sales: string };
}

export default function TenantListPage() {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      const qs = params.toString();
      const res = await api<{ success: boolean; data: TenantRow[] }>(
        `/api/admin/tenants${qs ? `?${qs}` : ''}`
      );
      setTenants(res.data);
    } catch {
      setError('Failed to load tenants');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchTenants();
  }, [fetchTenants]);

  return (
    <Container fluid>
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{t('tenants.title')}</h2>
        </Col>
        <Col xs="auto">
          <Button color="primary" onClick={() => navigate('/tenants/new')}>
            {t('tenants.create')}
          </Button>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={6}>
          <InputGroup>
            <Input
              placeholder={tc('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </InputGroup>
        </Col>
        <Col md={3}>
          <Input
            type="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">{t('tenants.status')}</option>
            <option value="active">{t('tenants.active')}</option>
            <option value="suspended">{t('tenants.suspended')}</option>
          </Input>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
        </div>
      ) : tenants.length === 0 ? (
        <Alert color="info">{t('tenants.noTenants')}</Alert>
      ) : (
        <Table responsive striped hover>
          <thead>
            <tr>
              <th>{t('tenants.businessName')}</th>
              <th>{t('tenants.gstin')}</th>
              <th>{t('tenants.status')}</th>
              <th>{t('tenants.owner')}</th>
              <th>{t('dashboard.totalSales')}</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((tenant) => (
              <tr
                key={tenant.id}
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/tenants/${tenant.id}`)}
              >
                <td>{tenant.business_name}</td>
                <td>{tenant.gstin ?? '-'}</td>
                <td>
                  <Badge color={tenant.subscription_status === 'active' ? 'success' : 'warning'}>
                    {tenant.subscription_status === 'active'
                      ? t('tenants.active')
                      : t('tenants.suspended')}
                  </Badge>
                </td>
                <td>{tenant.owner?.name ?? '-'}</td>
                <td>
                  {Number(tenant.stats.total_sales).toLocaleString('en-IN', {
                    style: 'currency',
                    currency: 'INR',
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Container>
  );
}
