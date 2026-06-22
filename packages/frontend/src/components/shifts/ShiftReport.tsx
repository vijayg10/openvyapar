import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Row,
  Col,
  Table,
  Button,
  Input,
  FormGroup,
  Label,
  Spinner,
  Alert,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface Shift {
  id: string;
  cashier_name: string;
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number | null;
  discrepancy: number | null;
  started_at: string;
  ended_at: string | null;
  total_sales: number;
  transaction_count: number;
}

export default function ShiftReport() {
  const { t } = useTranslation('shifts');
  const { t: tc } = useTranslation('common');

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openModalVisible, setOpenModalVisible] = useState(false);
  const [closeModalVisible, setCloseModalVisible] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [closingCash, setClosingCash] = useState('');
  const [activeShiftId, setActiveShiftId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchShifts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: Shift[] }>('/api/shifts');
      setShifts(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shifts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShifts();
  }, [fetchShifts]);

  const handleOpenShift = async () => {
    const amount = parseFloat(openingCash);
    if (isNaN(amount) || amount < 0) return;
    setSaving(true);
    setError('');
    try {
      await api('/api/shifts/open', {
        method: 'POST',
        body: JSON.stringify({ opening_cash: amount }),
      });
      setOpenModalVisible(false);
      setOpeningCash('');
      fetchShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open shift');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseShift = async () => {
    if (!activeShiftId) return;
    const amount = parseFloat(closingCash);
    if (isNaN(amount) || amount < 0) return;
    setSaving(true);
    setError('');
    try {
      await api(`/api/shifts/${activeShiftId}/close`, {
        method: 'POST',
        body: JSON.stringify({ closing_cash: amount }),
      });
      setCloseModalVisible(false);
      setClosingCash('');
      setActiveShiftId(null);
      fetchShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close shift');
    } finally {
      setSaving(false);
    }
  };

  const openCloseModal = (shiftId: string) => {
    setActiveShiftId(shiftId);
    setClosingCash('');
    setCloseModalVisible(true);
  };

  return (
    <>
      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center">
          <span>{t('shiftReport')}</span>
          <Button color="success" size="sm" onClick={() => setOpenModalVisible(true)}>
            {t('openShift')}
          </Button>
        </CardHeader>
        <CardBody>
          {error && <Alert color="danger">{error}</Alert>}

          {loading ? (
            <div className="text-center py-3">
              <Spinner />
              <p>{tc('common.loading')}</p>
            </div>
          ) : (
            <Table responsive hover>
              <thead>
                <tr>
                  <th>Cashier</th>
                  <th>Started</th>
                  <th>Ended</th>
                  <th className="text-end">{t('openingCash')}</th>
                  <th className="text-end">{t('closingCash')}</th>
                  <th className="text-end">{t('expectedCash')}</th>
                  <th className="text-end">{t('discrepancy')}</th>
                  <th>{tc('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((shift) => (
                  <tr key={shift.id}>
                    <td>{shift.cashier_name}</td>
                    <td>{new Date(shift.started_at).toLocaleString()}</td>
                    <td>{shift.ended_at ? new Date(shift.ended_at).toLocaleString() : '-'}</td>
                    <td className="text-end">{shift.opening_cash.toFixed(2)}</td>
                    <td className="text-end">{shift.closing_cash?.toFixed(2) ?? '-'}</td>
                    <td className="text-end">{shift.expected_cash?.toFixed(2) ?? '-'}</td>
                    <td className={`text-end ${shift.discrepancy && shift.discrepancy !== 0 ? 'text-danger' : ''}`}>
                      {shift.discrepancy?.toFixed(2) ?? '-'}
                    </td>
                    <td>
                      {!shift.ended_at && (
                        <Button color="warning" size="sm" onClick={() => openCloseModal(shift.id)}>
                          {t('closeShift')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      {/* Open Shift Modal */}
      <Modal isOpen={openModalVisible} toggle={() => setOpenModalVisible(false)}>
        <ModalHeader toggle={() => setOpenModalVisible(false)}>{t('openShift')}</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label>{t('openingCash')}</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={() => setOpenModalVisible(false)}>{tc('common.cancel')}</Button>
          <Button color="success" onClick={handleOpenShift} disabled={saving}>
            {saving ? <Spinner size="sm" /> : t('openShift')}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Close Shift Modal */}
      <Modal isOpen={closeModalVisible} toggle={() => setCloseModalVisible(false)}>
        <ModalHeader toggle={() => setCloseModalVisible(false)}>{t('closeShift')}</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label>{t('closingCash')}</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={closingCash}
              onChange={(e) => setClosingCash(e.target.value)}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={() => setCloseModalVisible(false)}>{tc('common.cancel')}</Button>
          <Button color="warning" onClick={handleCloseShift} disabled={saving}>
            {saving ? <Spinner size="sm" /> : t('closeShift')}
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}
