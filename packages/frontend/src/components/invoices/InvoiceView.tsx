import React from 'react';
import { Table, Row, Col } from 'reactstrap';
import { useTranslation } from 'react-i18next';

interface InvoiceItem {
  name: string;
  hsn_code: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  taxable_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

interface TaxSummary {
  tax_rate: number;
  taxable_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total_tax: number;
}

export interface InvoiceData {
  id: string;
  invoice_number: string;
  date: string;
  seller: {
    name: string;
    address: string;
    gstin: string;
    state_code: string;
  };
  buyer: {
    name: string;
    address: string;
    gstin: string | null;
    phone: string;
  };
  items: InvoiceItem[];
  tax_summary: TaxSummary[];
  subtotal: number;
  discount: number;
  tax_total: number;
  grand_total: number;
  amount_in_words: string;
}

interface InvoiceViewProps {
  invoice: InvoiceData;
}

export default function InvoiceView({ invoice }: InvoiceViewProps) {
  const { t } = useTranslation('invoices');

  return (
    <div className="p-4">
      <h3 className="text-center mb-4">{t('title')}</h3>

      <Row className="mb-4">
        <Col md={6}>
          <h6>{t('seller')}</h6>
          <div><strong>{invoice.seller.name}</strong></div>
          <div>{invoice.seller.address}</div>
          <div>GSTIN: {invoice.seller.gstin}</div>
        </Col>
        <Col md={6} className="text-md-end">
          <h6>{t('buyer')}</h6>
          <div><strong>{invoice.buyer.name}</strong></div>
          <div>{invoice.buyer.address}</div>
          {invoice.buyer.gstin && <div>GSTIN: {invoice.buyer.gstin}</div>}
          <div>Phone: {invoice.buyer.phone}</div>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={6}>
          <strong>{t('title')} #:</strong> {invoice.invoice_number}
        </Col>
        <Col md={6} className="text-md-end">
          <strong>Date:</strong> {new Date(invoice.date).toLocaleDateString()}
        </Col>
      </Row>

      <Table bordered responsive size="sm">
        <thead>
          <tr>
            <th>#</th>
            <th>Item</th>
            <th>{t('hsnCode')}</th>
            <th className="text-end">{t('quantity')}</th>
            <th className="text-end">{t('rate')}</th>
            <th className="text-end">{t('taxableAmount')}</th>
            <th className="text-end">{t('cgst')}</th>
            <th className="text-end">{t('sgst')}</th>
            <th className="text-end">{t('igst')}</th>
            <th className="text-end">Total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{item.name}</td>
              <td>{item.hsn_code}</td>
              <td className="text-end">{item.quantity}</td>
              <td className="text-end">{item.unit_price.toFixed(2)}</td>
              <td className="text-end">{item.taxable_amount.toFixed(2)}</td>
              <td className="text-end">{item.cgst.toFixed(2)}</td>
              <td className="text-end">{item.sgst.toFixed(2)}</td>
              <td className="text-end">{item.igst.toFixed(2)}</td>
              <td className="text-end">{item.total.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </Table>

      {invoice.tax_summary.length > 0 && (
        <Table bordered size="sm" className="w-auto ms-auto">
          <thead>
            <tr>
              <th>Tax Rate</th>
              <th className="text-end">{t('taxableAmount')}</th>
              <th className="text-end">{t('cgst')}</th>
              <th className="text-end">{t('sgst')}</th>
              <th className="text-end">{t('igst')}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.tax_summary.map((ts, i) => (
              <tr key={i}>
                <td>{ts.tax_rate}%</td>
                <td className="text-end">{ts.taxable_amount.toFixed(2)}</td>
                <td className="text-end">{ts.cgst.toFixed(2)}</td>
                <td className="text-end">{ts.sgst.toFixed(2)}</td>
                <td className="text-end">{ts.igst.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <div className="text-end mt-3">
        <div>Subtotal: {invoice.subtotal.toFixed(2)}</div>
        {invoice.discount > 0 && <div>Discount: -{invoice.discount.toFixed(2)}</div>}
        <div>Tax: {invoice.tax_total.toFixed(2)}</div>
        <hr className="ms-auto" style={{ width: '200px' }} />
        <div className="fs-5 fw-bold">{t('grandTotal')}: {invoice.grand_total.toFixed(2)}</div>
      </div>

      {invoice.amount_in_words && (
        <div className="mt-3">
          <strong>{t('amountInWords')}:</strong> {invoice.amount_in_words}
        </div>
      )}
    </div>
  );
}
