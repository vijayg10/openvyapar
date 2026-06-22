import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Table,
  Button,
  Spinner,
  Alert,
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface Branch {
  id: number;
  code: string;
  name: string;
  manager_name: string | null;
  is_active: boolean;
}

export default function BranchListPage() {
  const { t } = useTranslation('common');
  const tc = t;
  const navigate = useNavigate();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBranches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: Branch[] }>('/api/branches');
      setBranches(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load branches');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const handleDeactivate = async (id: number, currentlyActive: boolean) => {
    try {
      await api(`/api/branches/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !currentlyActive }),
      });
      fetchBranches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update branch');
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

  if (error) {
    return (
      <Container className="py-3">
        <Alert color="danger">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container fluid className="py-3">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>{t('branches.title')}</h2>
        <Button color="primary" onClick={() => navigate('/branches/new')}>
          {t('branches.createBranch')}
        </Button>
      </div>

      <Table responsive hover striped>
        <thead>
          <tr>
            <th>{t('branches.code')}</th>
            <th>{t('branches.name')}</th>
            <th>{t('branches.manager')}</th>
            <th>{t('common.status')}</th>
            <th>{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {branches.map((branch) => (
            <tr key={branch.id}>
              <td>{branch.code}</td>
              <td>{branch.name}</td>
              <td>{branch.manager_name ?? '-'}</td>
              <td>
                <Badge color={branch.is_active ? 'success' : 'secondary'}>
                  {branch.is_active ? t('common.active') : t('common.inactive')}
                </Badge>
              </td>
              <td>
                <Button
                  size="sm"
                  color="info"
                  className="me-2"
                  onClick={() => navigate(`/branches/${branch.id}/edit`)}
                >
                  {tc('common.edit')}
                </Button>
                <Button
                  size="sm"
                  color={branch.is_active ? 'warning' : 'success'}
                  onClick={() => handleDeactivate(branch.id, branch.is_active)}
                >
                  {branch.is_active ? t('branches.deactivate') : t('branches.activate')}
                </Button>
              </td>
            </tr>
          ))}
          {branches.length === 0 && (
            <tr>
              <td colSpan={5} className="text-center text-muted">
                {tc('common.noResults')}
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </Container>
  );
}
