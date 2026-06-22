import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Card,
  CardBody,
  CardHeader,
  Table,
  Button,
  Spinner,
  Alert,
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface SyncConflict {
  id: string;
  conflictType: string;
  tempInvoiceNumber: string;
  description: string;
  serverData: Record<string, unknown>;
  offlineData: Record<string, unknown>;
  createdAt: string;
  resolvedAt: string | null;
}

interface ConflictsResponse {
  success: boolean;
  data: SyncConflict[];
}

export default function SyncConflictsPage() {
  const { t } = useTranslation();
  const { t: tc } = useTranslation('common');

  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  const fetchConflicts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<ConflictsResponse>('/api/sync/conflicts');
      setConflicts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conflicts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConflicts();
  }, [fetchConflicts]);

  const handleResolve = async (conflictId: string) => {
    setActionLoading(conflictId);
    setSuccessMessage('');
    try {
      await api(`/api/sync/conflicts/${conflictId}/resolve`, {
        method: 'POST',
      });
      setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      setSuccessMessage(t('offline.syncComplete'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve conflict');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDismiss = async (conflictId: string) => {
    setActionLoading(conflictId);
    setSuccessMessage('');
    try {
      await api(`/api/sync/conflicts/${conflictId}/dismiss`, {
        method: 'POST',
      });
      setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      setSuccessMessage(t('offline.syncComplete'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to dismiss conflict');
    } finally {
      setActionLoading(null);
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
    <Container fluid className="py-3">
      <h2 className="mb-4">{t('offline.conflicts')}</h2>

      {error && (
        <Alert color="danger" toggle={() => setError('')}>
          {error}
        </Alert>
      )}

      {successMessage && (
        <Alert color="success" toggle={() => setSuccessMessage('')}>
          {successMessage}
        </Alert>
      )}

      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center">
          <span>{t('offline.conflicts')}</span>
          <Badge color="secondary" pill>
            {conflicts.length}
          </Badge>
        </CardHeader>
        <CardBody className="p-0">
          {conflicts.length === 0 ? (
            <div className="text-center text-muted py-4">
              {tc('common.noResults')}
            </div>
          ) : (
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>{t('offline.conflictType')}</th>
                  <th>Invoice</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th className="text-end">{tc('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {conflicts.map((conflict) => (
                  <tr key={conflict.id}>
                    <td>
                      <Badge color="warning" className="text-uppercase">
                        {conflict.conflictType}
                      </Badge>
                    </td>
                    <td className="font-monospace small">
                      {conflict.tempInvoiceNumber}
                    </td>
                    <td>{conflict.description}</td>
                    <td className="small text-muted">
                      {new Date(conflict.createdAt).toLocaleString()}
                    </td>
                    <td className="text-end text-nowrap">
                      <Button
                        color="success"
                        size="sm"
                        className="me-1"
                        disabled={actionLoading === conflict.id}
                        onClick={() => handleResolve(conflict.id)}
                      >
                        {actionLoading === conflict.id ? (
                          <Spinner size="sm" />
                        ) : (
                          t('offline.resolve')
                        )}
                      </Button>
                      <Button
                        color="outline-secondary"
                        size="sm"
                        disabled={actionLoading === conflict.id}
                        onClick={() => handleDismiss(conflict.id)}
                      >
                        {t('offline.dismiss')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
