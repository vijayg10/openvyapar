import React, { useState } from 'react';
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Row,
  Col,
  Alert,
  Spinner,
  Table,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMoneyBillWave,
  faCreditCard,
  faMobileAlt,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { api } from '../../services/api';
import { useCart } from '../../context/CartContext';

interface PaymentModalProps {
  isOpen: boolean;
  toggle: () => void;
  total: number;
  onSuccess: () => void;
}

interface PaymentEntry {
  method: string;
  amount: number;
}

const METHODS = [
  { key: 'cash', label: 'Cash', icon: faMoneyBillWave },
  { key: 'upi', label: 'UPI', icon: faMobileAlt },
  { key: 'card', label: 'Card', icon: faCreditCard },
] as const;

export default function PaymentModal({ isOpen, toggle, total, onSuccess }: PaymentModalProps) {
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const { items, customerId, discount } = useCart();

  const [selectedMethod, setSelectedMethod] = useState<string>('cash');
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [cashAmount, setCashAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const paidSoFar = payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = total - paidSoFar;
  const change = remaining < 0 ? Math.abs(remaining) : 0;

  const handleSelectMethod = (method: string) => {
    setSelectedMethod(method);
    if (method !== 'cash') {
      // For non-cash, add the full remaining amount immediately
      if (remaining > 0) {
        setPayments([...payments, { method, amount: remaining }]);
      }
    }
  };

  const handleAddCash = () => {
    const amount = parseFloat(cashAmount);
    if (isNaN(amount) || amount <= 0) return;
    setPayments([...payments, { method: 'cash', amount }]);
    setCashAmount('');
  };

  const handleRemovePayment = (index: number) => {
    setPayments(payments.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (paidSoFar < total) return;
    setLoading(true);
    setError('');
    try {
      await api('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: customerId,
          discount,
          items: items.map((i) => ({
            product_id: i.productId,
            variant_id: i.variantId,
            quantity: i.quantity,
            unit_price: i.unitPrice,
            tax_rate: i.taxRate,
          })),
          payments: payments.map((p) => ({
            method: p.method,
            amount: p.amount,
          })),
        }),
      });
      setPayments([]);
      setCashAmount('');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    setPayments([]);
    setCashAmount('');
    setError('');
    setSelectedMethod('cash');
    toggle();
  };

  return (
    <Modal isOpen={isOpen} toggle={handleToggle} size="md">
      <ModalHeader toggle={handleToggle}>{t('createSale')}</ModalHeader>
      <ModalBody>
        {error && <Alert color="danger">{error}</Alert>}

        {/* Total Display */}
        <div className="bg-light rounded p-3 text-center mb-4">
          <div className="text-muted small mb-1">{t('total')}</div>
          <h2 className="mb-0 fw-bold">{total.toFixed(2)}</h2>
        </div>

        {/* Payment Method Grid */}
        <h6 className="fw-bold mb-3">Select Payment</h6>
        <Row className="g-2 mb-4">
          {METHODS.map((method) => (
            <Col xs={4} key={method.key}>
              <div
                className={`payment-method-card d-flex flex-column align-items-center justify-content-center p-3 rounded border text-center${
                  selectedMethod === method.key ? ' active' : ''
                }`}
                style={{ cursor: 'pointer', minHeight: 80 }}
                onClick={() => handleSelectMethod(method.key)}
              >
                <FontAwesomeIcon
                  icon={method.icon}
                  size="lg"
                  className="mb-2"
                />
                <span className="fw-semibold small">{method.label}</span>
              </div>
            </Col>
          ))}
        </Row>

        {/* Cash Amount Input - only for cash */}
        {selectedMethod === 'cash' && remaining > 0 && (
          <div className="mb-4">
            <label className="form-label fw-semibold small text-muted">
              Enter Cash Amount
            </label>
            <Row className="g-2">
              <Col xs={8}>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={cashAmount}
                  placeholder={`Remaining: ${remaining.toFixed(2)}`}
                  onChange={(e) => setCashAmount(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCash()}
                  autoFocus
                />
              </Col>
              <Col xs={4}>
                <Button color="primary" block onClick={handleAddCash}>
                  Add
                </Button>
              </Col>
            </Row>
          </div>
        )}

        {/* Payment Entries */}
        {payments.length > 0 && (
          <div className="mb-3">
            <Table size="sm" borderless className="mb-0">
              <tbody>
                {payments.map((p, i) => (
                  <tr key={i} className="border-bottom">
                    <td>
                      <Badge method={p.method} />
                      <span className="text-uppercase fw-semibold small">{p.method}</span>
                    </td>
                    <td className="text-end fw-bold">{p.amount.toFixed(2)}</td>
                    <td className="text-end" style={{ width: 36 }}>
                      <Button
                        color="link"
                        size="sm"
                        className="text-danger p-0"
                        onClick={() => handleRemovePayment(i)}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}

        {/* Status */}
        {remaining > 0 && payments.length > 0 && (
          <Alert color="warning" className="py-2 text-center">
            Remaining: <strong>{remaining.toFixed(2)}</strong>
          </Alert>
        )}
        {change > 0 && (
          <Alert color="info" className="py-2 text-center">
            Change: <strong>{change.toFixed(2)}</strong>
          </Alert>
        )}
      </ModalBody>
      <ModalFooter className="d-flex gap-2">
        <Button color="outline-secondary" onClick={handleToggle}>
          {tc('common.cancel')}
        </Button>
        <Button color="primary" onClick={handleSubmit} disabled={loading || paidSoFar < total}>
          {loading ? <Spinner size="sm" /> : tc('common.confirm')}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

function Badge({ method }: { method: string }) {
  const icon = method === 'cash' ? faMoneyBillWave : method === 'upi' ? faMobileAlt : faCreditCard;
  return <FontAwesomeIcon icon={icon} className="me-2 text-muted" />;
}
