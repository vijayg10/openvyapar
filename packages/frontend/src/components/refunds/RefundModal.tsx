import React, { useState } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter, Button, Form, FormGroup, Label, Input, Table, Alert, Spinner } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface RefundItem {
  id?: string;
  sale_item_id?: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total?: number;
  total?: number;
  refunded_quantity?: number;
}

interface RefundModalProps {
  isOpen: boolean;
  toggle: () => void;
  saleId: string;
  items: RefundItem[];
  onRefundComplete: () => void;
}

const RefundModal: React.FC<RefundModalProps> = ({ isOpen, toggle, saleId, items, onRefundComplete }) => {
  const { t } = useTranslation('refunds');
  const [refundItems, setRefundItems] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState('cash');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const getItemId = (item: RefundItem) => item.sale_item_id ?? item.id ?? '';

  const handleQuantityChange = (itemId: string, qty: number) => {
    setRefundItems((prev) => ({ ...prev, [itemId]: qty }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const selectedItems = Object.entries(refundItems)
        .filter(([, qty]) => qty > 0)
        .map(([sale_item_id, quantity]) => ({ sale_item_id, quantity }));

      await api(`/api/sales/${saleId}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          items: selectedItems,
          refund_method: refundMethod,
          reason,
        }),
      });
      onRefundComplete();
      toggle();
    } catch (err: any) {
      setError(err.message || 'Failed to process refund');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} toggle={toggle} size="lg">
      <ModalHeader toggle={toggle}>{t('processRefund')}</ModalHeader>
      <ModalBody>
        {error && <Alert color="danger">{error}</Alert>}
        <Table responsive>
          <thead>
            <tr>
              <th>{t('selectItems')}</th>
              <th>{t('quantity')}</th>
              <th>{t('quantity')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const itemId = getItemId(item);
              const maxQty = item.quantity - (item.refunded_quantity ?? 0);
              return (
                <tr key={itemId}>
                  <td>{item.product_name}</td>
                  <td>{maxQty}</td>
                  <td>
                    <Input
                      type="number"
                      min={0}
                      max={maxQty}
                      value={refundItems[itemId] ?? 0}
                      onChange={(e) => handleQuantityChange(itemId, Number(e.target.value))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <FormGroup>
          <Label>{t('refundMethod')}</Label>
          <Input type="select" value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
            <option value="cash">{t('cash')}</option>
            <option value="credit_note">{t('creditNote')}</option>
            <option value="original_method">{t('originalMethod')}</option>
          </Input>
        </FormGroup>
        <FormGroup>
          <Label>{t('reason')}</Label>
          <Input type="textarea" value={reason} onChange={(e) => setReason(e.target.value)} required />
        </FormGroup>
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" onClick={toggle}>{t('common:common.cancel')}</Button>
        <Button color="danger" onClick={handleSubmit} disabled={loading}>
          {loading ? <Spinner size="sm" /> : t('processRefund')}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

export default RefundModal;
