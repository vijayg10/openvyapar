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

interface User {
  id: string;
  name: string;
  phone: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

interface UserFormData {
  name: string;
  phone: string;
  role: string;
  password: string;
}

const emptyForm: UserFormData = { name: '', phone: '', role: 'cashier', password: '' };

export default function UserManagementPage() {
  const { t } = useTranslation('users');
  const { t: tc } = useTranslation('common');

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<UserFormData>(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: User[] }>('/api/users');
      setUsers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (user: User) => {
    setEditId(user.id);
    setForm({ name: user.name, phone: user.phone, role: user.role, password: '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editId) {
        const body: Record<string, string> = { name: form.name, phone: form.phone, role: form.role };
        if (form.password) body.password = form.password;
        await api(`/api/users/${editId}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await api('/api/users', { method: 'POST', body: JSON.stringify(form) });
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (user: User) => {
    try {
      await api(`/api/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    }
  };

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col><h2>{t('title')}</h2></Col>
        <Col xs="auto">
          <Button color="primary" onClick={openCreate}>{t('createUser')}</Button>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : users.length === 0 ? (
        <Alert color="info">{t('noUsers')}</Alert>
      ) : (
        <Table responsive hover striped>
          <thead>
            <tr>
              <th>{t('name')}</th>
              <th>{t('phone')}</th>
              <th>{t('role')}</th>
              <th>Status</th>
              <th>{tc('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.phone}</td>
                <td><Badge color="info">{user.role}</Badge></td>
                <td>
                  {user.is_active ? (
                    <Badge color="success">{t('active')}</Badge>
                  ) : (
                    <Badge color="secondary">{t('inactive')}</Badge>
                  )}
                </td>
                <td>
                  <Button color="primary" size="sm" className="me-1" onClick={() => openEdit(user)}>
                    {tc('common.edit')}
                  </Button>
                  <Button
                    color={user.is_active ? 'warning' : 'success'}
                    size="sm"
                    outline
                    onClick={() => toggleActive(user)}
                  >
                    {user.is_active ? t('inactive') : t('active')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)}>
        <Form onSubmit={handleSubmit}>
          <ModalHeader toggle={() => setModalOpen(false)}>
            {editId ? tc('common.edit') : t('createUser')}
          </ModalHeader>
          <ModalBody>
            <FormGroup>
              <Label>{t('name')}</Label>
              <Input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </FormGroup>
            <FormGroup>
              <Label>{t('phone')}</Label>
              <Input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </FormGroup>
            <FormGroup>
              <Label>{t('role')}</Label>
              <Input
                type="select"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="owner">{t('owner')}</option>
                <option value="manager">{t('manager')}</option>
                <option value="cashier">{t('cashier')}</option>
              </Input>
            </FormGroup>
            <FormGroup>
              <Label>{t('password')}{editId ? ' (leave blank to keep)' : ''}</Label>
              <Input
                type="password"
                required={!editId}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" onClick={() => setModalOpen(false)}>{tc('common.cancel')}</Button>
            <Button color="primary" type="submit" disabled={saving}>
              {saving ? <Spinner size="sm" /> : tc('common.save')}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </Container>
  );
}
