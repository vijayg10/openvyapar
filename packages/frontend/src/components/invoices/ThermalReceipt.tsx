import React from 'react';
import { useTranslation } from 'react-i18next';
import type { InvoiceData } from './InvoiceView';

interface ThermalReceiptProps {
  invoice: InvoiceData;
}

const styles: Record<string, React.CSSProperties> = {
  receipt: {
    width: '80mm',
    fontFamily: 'monospace',
    fontSize: '12px',
    padding: '4mm',
    margin: '0 auto',
  },
  center: {
    textAlign: 'center',
  },
  separator: {
    borderTop: '1px dashed #000',
    margin: '4px 0',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
  },
  bold: {
    fontWeight: 'bold',
  },
  itemRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '11px',
  },
};

export default function ThermalReceipt({ invoice }: ThermalReceiptProps) {
  const { t } = useTranslation('invoices');

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .thermal-receipt, .thermal-receipt * { visibility: visible; }
          .thermal-receipt { position: absolute; left: 0; top: 0; width: 80mm; }
          @page { size: 80mm auto; margin: 0; }
        }
      `}</style>
      <div className="thermal-receipt" style={styles.receipt}>
        {/* Header */}
        <div style={styles.center}>
          <div style={{ ...styles.bold, fontSize: '14px' }}>{invoice.seller.name}</div>
          <div>{invoice.seller.address}</div>
          <div>GSTIN: {invoice.seller.gstin}</div>
        </div>

        <div style={styles.separator} />

        <div style={styles.row}>
          <span>{t('title')} #: {invoice.invoice_number}</span>
        </div>
        <div>Date: {new Date(invoice.date).toLocaleString()}</div>
        {invoice.buyer.name && <div>Customer: {invoice.buyer.name}</div>}

        <div style={styles.separator} />

        {/* Items */}
        {invoice.items.map((item, i) => (
          <div key={i}>
            <div>{item.name}</div>
            <div style={styles.itemRow}>
              <span>{item.quantity} x {item.unit_price.toFixed(2)}</span>
              <span>{item.total.toFixed(2)}</span>
            </div>
          </div>
        ))}

        <div style={styles.separator} />

        {/* Totals */}
        <div style={styles.row}>
          <span>Subtotal</span>
          <span>{invoice.subtotal.toFixed(2)}</span>
        </div>
        {invoice.discount > 0 && (
          <div style={styles.row}>
            <span>Discount</span>
            <span>-{invoice.discount.toFixed(2)}</span>
          </div>
        )}
        <div style={styles.row}>
          <span>Tax</span>
          <span>{invoice.tax_total.toFixed(2)}</span>
        </div>
        <div style={{ ...styles.separator, borderTopStyle: 'double' as const }} />
        <div style={{ ...styles.row, ...styles.bold, fontSize: '14px' }}>
          <span>{t('grandTotal')}</span>
          <span>{invoice.grand_total.toFixed(2)}</span>
        </div>

        <div style={styles.separator} />

        {/* Footer */}
        <div style={styles.center}>
          <div>Thank you for your purchase!</div>
        </div>
      </div>
    </>
  );
}
