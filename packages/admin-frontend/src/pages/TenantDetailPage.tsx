import React, { useEffect, useState, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardTitle,
  Table,
  Badge,
  Button,
  Spinner,
  Alert,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormGroup,
  Label,
  Input,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface TenantDetail {
  id: string;
  business_name: string;
  gstin: string | null;
  state_code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  subscription_status: string;
  created_at: string;
  users: Array<{
    id: string;
    name: string;
    phone: string;
    role: string;
    is_active: boolean;
    created_at: string;
  }>;
  stats: {
    transaction_count: number;
    total_sales: string;
    user_count: number;
  };
}

export default function TenantDetailPage() {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [tenant, setTenant] = useState<TenantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [suspendModal, setSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchTenant = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ success: boolean; data: TenantDetail }>(
        `/api/admin/tenants/${id}`
      );
      setTenant(res.data);
    } catch {
      setError('Failed to load tenant');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTenant();
  }, [fetchTenant]);

  const handleStatusChange = async (newStatus: string) => {
    setActionLoading(true);
    try {
      await api(`/api/admin/tenants/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          subscription_status: newStatus,
          ...(newStatus === 'suspended' ? { suspension_reason: suspendReason } : {}),
        }),
      });
      setSuspendModal(false);
      setSuspendReason('');
      await fetchTenant();
    } catch {
      setError('Failed to update tenant status');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <Container className="text-center py-5">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  if (error || !tenant) {
    return (
      <Container>
        <Alert color="danger">{error || 'Tenant not found'}</Alert>
      </Container>
    );
  }

  return (
    <Container fluid>
      <Button color="link" className="mb-3 p-0" onClick={() => navigate('/tenants')}>
        {tc('common.back')}
      </Button>

      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{tenant.business_name}</h2>
        </Col>
        <Col xs="auto">
          {tenant.subscription_status === 'active' ? (
            <Button color="warning" onClick={() => setSuspendModal(true)}>
              {t('tenants.suspend')}
            </Button>
          ) : (
            <Button
              color="success"
              onClick={() => handleStatusChange('active')}
              disabled={actionLoading}
            >
              {actionLoading ? <Spinner size="sm" /> : t('tenants.activate')}
            </Button>
          )}
        </Col>
      </Row>

      <Row className="mb-4">
        <Col md={4}>
          <Card>
            <CardBody>
              <CardTitle tag="h6" className="text-muted">
                {t('tenants.status')}
              </CardTitle>
              <Badge
                color={tenant.subscription_status === 'active' ? 'success' : 'warning'}
                className="fs-6"
              >
                {tenant.subscription_status === 'active'
                  ? t('tenants.active')
                  : t('tenants.suspended')}
              </Badge>
            </CardBody>
          </Card>
        </Col>
        <Col md={4}>
          <Card>
            <CardBody>
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.totalTransactions')}
              </CardTitle>
              <h4>{tenant.stats.transaction_count}</h4>
            </CardBody>
          </Card>
        </Col>
        <Col md={4}>
          <Card>
            <CardBody>
              <CardTitle tag="h6" className="text-muted">
                {t('dashboard.totalSales')}
              </CardTitle>
              <h4>
                {Number(tenant.stats.total_sales).toLocaleString('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                })}
              </h4>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card className="mb-4">
        <CardBody>
          <CardTitle tag="h5">{t('tenants.title')}</CardTitle>
          <Row>
            <Col md={6}>
              <p>
                <strong>{t('tenants.gstin')}:</strong> {tenant.gstin ?? '-'}
              </p>
              <p>
                <strong>{t('tenants.stateCode')}:</strong> {tenant.state_code}
              </p>
            </Col>
            <Col md={6}>
              <p>
                <strong>{t('tenants.address')}:</strong> {tenant.address ?? '-'}
              </p>
              <p>
                <strong>{t('users.email')}:</strong> {tenant.email ?? '-'}
              </p>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <CardTitle tag="h5">{t('users.title')}</CardTitle>
          <Table responsive striped>
            <thead>
              <tr>
                <th>{t('users.name')}</th>
                <th>Phone</th>
                <th>{t('users.role')}</th>
                <th>{t('tenants.status')}</th>
              </tr>
            </thead>
            <tbody>
              {tenant.users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.phone}</td>
                  <td>{user.role}</td>
                  <td>
                    <Badge color={user.is_active ? 'success' : 'secondary'}>
                      {user.is_active ? t('tenants.active') : 'Inactive'}
                    </Badge>
                  </td>
                </tr>
              ))}
              {tenant.users.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted">
                    {tc('common.noResults')}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>

      <Modal isOpen={suspendModal} toggle={() => setSuspendModal(false)}>
        <ModalHeader toggle={() => setSuspendModal(false)}>
          {t('tenants.suspend')}
        </ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label>{t('tenants.reason')}</Label>
            <Input
              type="textarea"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button
            color="warning"
            onClick={() => handleStatusChange('suspended')}
            disabled={actionLoading}
          >
            {actionLoading ? <Spinner size="sm" /> : tc('common.confirm')}
          </Button>
          <Button color="secondary" onClick={() => setSuspendModal(false)}>
            {tc('common.cancel')}
          </Button>
        </ModalFooter>
      </Modal>
    </Container>
  );
}
