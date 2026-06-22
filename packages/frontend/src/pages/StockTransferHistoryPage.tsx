import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Table,
  Spinner,
  Alert,
  FormGroup,
  Label,
  Input,
  Row,
  Col,
  Button,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface StockTransfer {
  id: number;
  created_at: string;
  source_branch_name: string;
  destination_branch_name: string;
  product_name: string;
  quantity: number;
  transferred_by: string;
  reason: string | null;
}

export default function StockTransferHistoryPage() {
  const { t } = useTranslation('common');
  const { t: tc } = useTranslation('common');

  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchTransfers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('start_date', startDate);
      if (endDate) params.set('end_date', endDate);
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await api<{ success: boolean; data: StockTransfer[] }>(
        `/api/stock-transfers${query}`
      );
      setTransfers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transfers');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchTransfers();
  }, [fetchTransfers]);

  const handleFilter = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTransfers();
  };

  return (
    <Container fluid className="py-3">
      <h2 className="mb-4">{t('stockTransfers.history')}</h2>

      <form onSubmit={handleFilter}>
        <Row className="mb-3 align-items-end">
          <Col xs={12} md={3}>
            <FormGroup>
              <Label for="startDate">{t('stockTransfers.date')}</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </FormGroup>
          </Col>
          <Col xs={12} md={3}>
            <FormGroup>
              <Label for="endDate">{t('stockTransfers.date')}</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </FormGroup>
          </Col>
          <Col xs={12} md={3}>
            <FormGroup>
              <Button type="submit" color="primary">
                {t('common.search')}
              </Button>
            </FormGroup>
          </Col>
        </Row>
      </form>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : (
        <Table responsive hover striped>
          <thead>
            <tr>
              <th>{t('stockTransfers.date')}</th>
              <th>{t('stockTransfers.fromBranch')}</th>
              <th>{t('stockTransfers.toBranch')}</th>
              <th>{t('stockTransfers.product')}</th>
              <th className="text-end">{t('stockTransfers.quantity')}</th>
              <th>{t('stockTransfers.transferredBy')}</th>
              <th>{t('stockTransfers.reason')}</th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((tr) => (
              <tr key={tr.id}>
                <td>{new Date(tr.created_at).toLocaleDateString()}</td>
                <td>{tr.source_branch_name}</td>
                <td>{tr.destination_branch_name}</td>
                <td>{tr.product_name}</td>
                <td className="text-end">{tr.quantity}</td>
                <td>{tr.transferred_by}</td>
                <td>{tr.reason ?? '-'}</td>
              </tr>
            ))}
            {transfers.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center text-muted">
                  {tc('common.noResults')}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
    </Container>
  );
}
