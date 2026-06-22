import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env';

interface InvoiceData {
  invoice_number: string;
  date: unknown;
  seller: { name: string; address: string | null; gstin: string | null; state_code: string; phone: string | null };
  buyer: { name: string | null; address: string | null; gstin: string | null; phone: string | null };
  items: Array<{
    description: string; hsn_code: string | null; quantity: number;
    unit_price: number; discount: number; taxable_amount: number;
    cgst_rate: number; cgst_amount: number; sgst_rate: number; sgst_amount: number;
    igst_rate: number; igst_amount: number; line_total: number;
  }>;
  subtotal: number;
  total_discount: number;
  total_tax: number;
  grand_total: number;
  amount_in_words: string;
  is_inter_state: boolean;
}

export async function generateInvoicePdf(data: InvoiceData, saleId: string): Promise<string> {
  const dir = path.resolve(env.UPLOAD_DIR, 'invoices');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const filename = `INV-${data.invoice_number.replace(/\//g, '-')}.pdf`;
  const filepath = path.join(dir, filename);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filepath);

    doc.pipe(stream);

    // Header
    doc.fontSize(18).text('TAX INVOICE', { align: 'center' });
    doc.moveDown(0.5);

    // Seller info
    doc.fontSize(12).text(data.seller.name, { align: 'left' });
    if (data.seller.address) doc.fontSize(9).text(data.seller.address);
    if (data.seller.gstin) doc.text(`GSTIN: ${data.seller.gstin}`);
    if (data.seller.phone) doc.text(`Phone: ${data.seller.phone}`);
    doc.moveDown();

    // Invoice details
    doc.fontSize(10).text(`Invoice No: ${data.invoice_number}`);
    doc.text(`Date: ${new Date(data.date as string).toLocaleDateString('en-IN')}`);
    doc.moveDown();

    // Buyer info
    if (data.buyer.name) {
      doc.text('Bill To:');
      doc.text(data.buyer.name);
      if (data.buyer.address) doc.text(data.buyer.address);
      if (data.buyer.gstin) doc.text(`GSTIN: ${data.buyer.gstin}`);
      doc.moveDown();
    }

    // Items table header
    doc.fontSize(8);
    const tableTop = doc.y;
    doc.text('Item', 50, tableTop, { width: 150 });
    doc.text('HSN', 200, tableTop, { width: 50 });
    doc.text('Qty', 250, tableTop, { width: 30, align: 'right' });
    doc.text('Rate', 285, tableTop, { width: 55, align: 'right' });
    doc.text('Tax', 345, tableTop, { width: 55, align: 'right' });
    doc.text('Amount', 405, tableTop, { width: 55, align: 'right' });
    doc.moveDown();

    // Line under header
    doc.moveTo(50, doc.y).lineTo(460, doc.y).stroke();
    doc.moveDown(0.3);

    // Items
    for (const item of data.items) {
      const y = doc.y;
      doc.text(item.description, 50, y, { width: 150 });
      doc.text(item.hsn_code ?? '', 200, y, { width: 50 });
      doc.text(String(item.quantity), 250, y, { width: 30, align: 'right' });
      doc.text(item.unit_price.toFixed(2), 285, y, { width: 55, align: 'right' });
      const taxAmt = item.cgst_amount + item.sgst_amount + item.igst_amount;
      doc.text(taxAmt.toFixed(2), 345, y, { width: 55, align: 'right' });
      doc.text(item.line_total.toFixed(2), 405, y, { width: 55, align: 'right' });
      doc.moveDown();
    }

    // Totals
    doc.moveTo(50, doc.y).lineTo(460, doc.y).stroke();
    doc.moveDown(0.3);
    doc.fontSize(9);
    doc.text(`Subtotal: ${data.subtotal.toFixed(2)}`, { align: 'right' });
    if (data.total_discount > 0) doc.text(`Discount: -${data.total_discount.toFixed(2)}`, { align: 'right' });
    doc.text(`Tax: ${data.total_tax.toFixed(2)}`, { align: 'right' });
    doc.fontSize(11).text(`Grand Total: ₹${data.grand_total.toFixed(2)}`, { align: 'right' });
    doc.moveDown();
    doc.fontSize(8).text(`Amount in words: ${data.amount_in_words}`);

    doc.end();

    stream.on('finish', () => resolve(`/uploads/invoices/${filename}`));
    stream.on('error', reject);
  });
}
