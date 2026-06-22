import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  ModalHeader,
  ModalBody,
  Table,
  Button,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface HeldSale {
  id: string;
  item_count: number;
  estimated_total: number;
  notes: string | null;
  created_at: string;
}

interface HeldSalesProps {
  isOpen: boolean;
  toggle: () => void;
}

export default function HeldSales({ isOpen, toggle }: HeldSalesProps) {
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const [heldSales, setHeldSales] = useState<HeldSale[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchHeldSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: HeldSale[] }>('/api/sales/held');
      setHeldSales(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load held sales');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchHeldSales();
    }
  }, [isOpen, fetchHeldSales]);

  const handleRecall = async (id: string) => {
    try {
      await api(`/api/sales/held/${id}/recall`, { method: 'POST' });
      fetchHeldSales();
      toggle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to recall sale');
    }
  };

  const handleDiscard = async (id: string) => {
    if (!window.confirm(tc('common.confirm'))) return;
    try {
      await api(`/api/sales/held/${id}`, { method: 'DELETE' });
      fetchHeldSales();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to discard sale');
    }
  };

  return (
    <Modal isOpen={isOpen} toggle={toggle} size="lg">
      <ModalHeader toggle={toggle}>{t('heldSales')}</ModalHeader>
      <ModalBody>
        {error && <Alert color="danger">{error}</Alert>}

        {loading ? (
          <div className="text-center py-3">
            <Spinner />
          </div>
        ) : heldSales.length === 0 ? (
          <Alert color="info">{t('noSales')}</Alert>
        ) : (
          <Table responsive hover>
            <thead>
              <tr>
                <th>{t('date')}</th>
                <th>Items</th>
                <th>{t('total')}</th>
                <th>Notes</th>
                <th>{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {heldSales.map((sale) => (
                <tr key={sale.id}>
                  <td>{new Date(sale.created_at).toLocaleString()}</td>
                  <td>{sale.item_count}</td>
                  <td>{sale.estimated_total.toFixed(2)}</td>
                  <td>{sale.notes ?? '-'}</td>
                  <td>
                    <Button color="primary" size="sm" className="me-1" onClick={() => handleRecall(sale.id)}>
                      {t('recall')}
                    </Button>
                    <Button color="danger" size="sm" outline onClick={() => handleDiscard(sale.id)}>
                      {t('discard')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </ModalBody>
    </Modal>
  );
}
