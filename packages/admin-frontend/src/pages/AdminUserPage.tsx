import React, { useEffect, useState, useCallback, type FormEvent } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Button,
  Badge,
  Spinner,
  Alert,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Form,
  FormGroup,
  Label,
  Input,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export default function AdminUserPage() {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('common');

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: AdminUser[] }>('/api/admin/users');
      setUsers(res.data);
    } catch {
      setError('Failed to load admin users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setRole('admin');
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setError('');

    try {
      await api('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      });
      setModalOpen(false);
      resetForm();
      await fetchUsers();
    } catch {
      setError('Failed to create admin user');
    } finally {
      setFormLoading(false);
    }
  };

  const toggleActive = async (user: AdminUser) => {
    try {
      await api(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      await fetchUsers();
    } catch {
      setError('Failed to update user');
    }
  };

  return (
    <Container fluid>
      <Row className="mb-3 align-items-center">
        <Col>
          <h2>{t('users.title')}</h2>
        </Col>
        <Col xs="auto">
          <Button
            color="primary"
            onClick={() => {
              resetForm();
              setModalOpen(true);
            }}
          >
            {t('users.create')}
          </Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
        </div>
      ) : (
        <Table responsive striped>
          <thead>
            <tr>
              <th>{t('users.name')}</th>
              <th>{t('users.email')}</th>
              <th>{t('users.role')}</th>
              <th>{t('tenants.status')}</th>
              <th>{tc('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>
                  <Badge color="info">{user.role}</Badge>
                </td>
                <td>
                  <Badge color={user.is_active ? 'success' : 'secondary'}>
                    {user.is_active ? t('tenants.active') : 'Inactive'}
                  </Badge>
                </td>
                <td>
                  <Button
                    size="sm"
                    color={user.is_active ? 'warning' : 'success'}
                    onClick={() => toggleActive(user)}
                  >
                    {user.is_active ? t('tenants.suspend') : t('tenants.activate')}
                  </Button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-muted">
                  {tc('common.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}

      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)}>
        <Form onSubmit={handleCreate}>
          <ModalHeader toggle={() => setModalOpen(false)}>
            {t('users.create')}
          </ModalHeader>
          <ModalBody>
            <FormGroup>
              <Label>{t('users.name')}</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </FormGroup>
            <FormGroup>
              <Label>{t('users.email')}</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label>{tc('login.password')}</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </FormGroup>
            <FormGroup>
              <Label>{t('users.role')}</Label>
              <Input
                type="select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="admin">{t('users.admin')}</option>
                <option value="sales">{t('users.sales')}</option>
                <option value="support">{t('users.support')}</option>
              </Input>
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Button color="primary" type="submit" disabled={formLoading}>
              {formLoading ? <Spinner size="sm" /> : tc('common.save')}
            </Button>
            <Button color="secondary" onClick={() => setModalOpen(false)}>
              {tc('common.cancel')}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </Container>
  );
}
