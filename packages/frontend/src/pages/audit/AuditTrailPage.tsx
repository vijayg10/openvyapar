import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Table,
  Input,
  Spinner,
  Alert,
  Badge,
  Pagination,
  PaginationItem,
  PaginationLink,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface AuditEntry {
  id: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string | null;
  created_at: string;
}

interface PaginatedResponse {
  success: boolean;
  data: AuditEntry[];
  meta: { page: number; limit: number; total: number };
}

export default function AuditTrailPage() {
  const { t: tc } = useTranslation('common');

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const limit = 30;

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (actionFilter) params.set('action', actionFilter);
      if (entityFilter) params.set('entity_type', entityFilter);
      const res = await api<PaginatedResponse>(`/api/audit?${params.toString()}`);
      setEntries(res.data);
      setTotalPages(Math.ceil(res.meta.total / res.meta.limit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, entityFilter]);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const actionColor = (action: string) => {
    if (action.includes('create')) return 'success';
    if (action.includes('update')) return 'info';
    if (action.includes('delete')) return 'danger';
    return 'secondary';
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const items: React.ReactNode[] = [];
    items.push(
      <PaginationItem key="prev" disabled={page === 1}>
        <PaginationLink previous onClick={() => setPage(page - 1)} />
      </PaginationItem>,
    );
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i++) {
      items.push(
        <PaginationItem key={i} active={i === page}>
          <PaginationLink onClick={() => setPage(i)}>{i}</PaginationLink>
        </PaginationItem>,
      );
    }
    items.push(
      <PaginationItem key="next" disabled={page === totalPages}>
        <PaginationLink next onClick={() => setPage(page + 1)} />
      </PaginationItem>,
    );
    return <Pagination className="justify-content-center mt-3">{items}</Pagination>;
  };

  return (
    <Container fluid className="py-3">
      <Row className="mb-3">
        <Col><h2>Audit Trail</h2></Col>
      </Row>

      <Row className="mb-3">
        <Col xs={6} md={3} className="mb-2">
          <Input
            type="select"
            value={actionFilter}
            onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Actions</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="delete">Delete</option>
            <option value="login">Login</option>
            <option value="refund">Refund</option>
          </Input>
        </Col>
        <Col xs={6} md={3} className="mb-2">
          <Input
            type="select"
            value={entityFilter}
            onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Entities</option>
            <option value="sale">Sale</option>
            <option value="product">Product</option>
            <option value="customer">Customer</option>
            <option value="user">User</option>
            <option value="shift">Shift</option>
          </Input>
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : (
        <>
          <Table responsive hover striped>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Entity ID</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.created_at).toLocaleString()}</td>
                  <td>{entry.user_name}</td>
                  <td><Badge color={actionColor(entry.action)}>{entry.action}</Badge></td>
                  <td>{entry.entity_type}</td>
                  <td className="text-muted small">{entry.entity_id}</td>
                  <td className="small">{entry.details ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {renderPagination()}
        </>
      )}
    </Container>
  );
}
