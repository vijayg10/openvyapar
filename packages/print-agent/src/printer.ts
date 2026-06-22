import escpos from 'escpos';
import USB from 'escpos-usb';
import Network from 'escpos-network';

export interface ReceiptItem {
  name: string;
  quantity: number;
  unit_price: number;
  total: number;
  hsn?: string;
}

export interface TaxLine {
  label: string;
  rate: number;
  amount: number;
}

export interface PaymentLine {
  method: string;
  amount: number;
  reference?: string;
}

export interface ReceiptData {
  store_name: string;
  store_address?: string;
  gstin?: string;
  invoice_number: string;
  date: string;
  cashier?: string;
  customer_name?: string;
  customer_phone?: string;
  items: ReceiptItem[];
  subtotal: number;
  taxes: TaxLine[];
  discount?: number;
  total: number;
  payments: PaymentLine[];
  footer_text?: string;
  barcode?: string;
}

export type PaperWidth = '58mm' | '80mm';

const CHAR_WIDTHS: Record<PaperWidth, number> = {
  '58mm': 32,
  '80mm': 48,
};

function padLine(left: string, right: string, width: number): string {
  const gap = width - left.length - right.length;
  if (gap <= 0) {
    return left.substring(0, width - right.length - 1) + ' ' + right;
  }
  return left + ' '.repeat(gap) + right;
}

function centerText(text: string, width: number): string {
  const pad = Math.max(0, Math.floor((width - text.length) / 2));
  return ' '.repeat(pad) + text;
}

function dashedLine(width: number): string {
  return '-'.repeat(width);
}

export function buildReceipt(data: ReceiptData, paperWidth: PaperWidth = '80mm'): string[] {
  const w = CHAR_WIDTHS[paperWidth];
  const lines: string[] = [];

  // Header - store info
  lines.push(centerText(data.store_name, w));
  if (data.store_address) {
    // Split long address lines
    const addrWords = data.store_address.split(' ');
    let line = '';
    for (const word of addrWords) {
      if ((line + ' ' + word).trim().length > w) {
        lines.push(centerText(line.trim(), w));
        line = word;
      } else {
        line = line ? line + ' ' + word : word;
      }
    }
    if (line) lines.push(centerText(line.trim(), w));
  }
  if (data.gstin) {
    lines.push(centerText(`GSTIN: ${data.gstin}`, w));
  }

  lines.push(dashedLine(w));

  // Invoice info
  lines.push(padLine(`Inv: ${data.invoice_number}`, '', w));
  lines.push(padLine(`Date: ${data.date}`, '', w));
  if (data.cashier) {
    lines.push(padLine(`Cashier: ${data.cashier}`, '', w));
  }
  if (data.customer_name) {
    lines.push(padLine(`Customer: ${data.customer_name}`, '', w));
  }
  if (data.customer_phone) {
    lines.push(padLine(`Phone: ${data.customer_phone}`, '', w));
  }

  lines.push(dashedLine(w));

  // Items header
  const qtyCol = 5;
  const priceCol = 9;
  const totalCol = 10;
  const nameCol = w - qtyCol - priceCol - totalCol - 3;

  lines.push(
    padLine(
      'Item'.padEnd(nameCol) + ' ' + 'Qty'.padStart(qtyCol) + ' ' + 'Price'.padStart(priceCol),
      'Total'.padStart(totalCol),
      w,
    ),
  );
  lines.push(dashedLine(w));

  // Items
  for (const item of data.items) {
    const name = item.name.length > nameCol ? item.name.substring(0, nameCol) : item.name;
    const qty = String(item.quantity).padStart(qtyCol);
    const price = item.unit_price.toFixed(2).padStart(priceCol);
    const total = item.total.toFixed(2).padStart(totalCol);
    lines.push(`${name.padEnd(nameCol)} ${qty} ${price} ${total}`);
  }

  lines.push(dashedLine(w));

  // Subtotal
  lines.push(padLine('Subtotal:', data.subtotal.toFixed(2), w));

  // Taxes
  for (const tax of data.taxes) {
    lines.push(padLine(`${tax.label} (${tax.rate}%):`, tax.amount.toFixed(2), w));
  }

  // Discount
  if (data.discount && data.discount > 0) {
    lines.push(padLine('Discount:', `-${data.discount.toFixed(2)}`, w));
  }

  lines.push(dashedLine(w));

  // Total
  lines.push(padLine('TOTAL:', data.total.toFixed(2), w));

  lines.push(dashedLine(w));

  // Payments
  for (const payment of data.payments) {
    const label = payment.method.charAt(0).toUpperCase() + payment.method.slice(1);
    lines.push(padLine(`Paid (${label}):`, payment.amount.toFixed(2), w));
    if (payment.reference) {
      lines.push(padLine(`  Ref: ${payment.reference}`, '', w));
    }
  }

  lines.push(dashedLine(w));

  // Footer
  if (data.footer_text) {
    lines.push(centerText(data.footer_text, w));
  }
  lines.push(centerText('Thank you for your purchase!', w));

  // Barcode placeholder text
  if (data.barcode) {
    lines.push('');
    lines.push(centerText(`||| ${data.barcode} |||`, w));
  }

  lines.push('');
  lines.push('');

  return lines;
}

const isVirtualMode = (): boolean => !!process.env.VIRTUAL_PRINTER;

export async function printToDevice(
  receiptLines: string[],
  connectionType: 'usb' | 'network',
  networkAddress?: string,
): Promise<void> {
  if (isVirtualMode()) {
    console.log('\n========== VIRTUAL PRINTER OUTPUT ==========');
    for (const line of receiptLines) {
      console.log(line);
    }
    console.log('========== END VIRTUAL PRINTER OUTPUT ==========\n');
    return;
  }

  return new Promise((resolve, reject) => {
    let device: any;

    try {
      if (connectionType === 'usb') {
        device = new USB();
      } else if (connectionType === 'network' && networkAddress) {
        const [ip, portStr] = networkAddress.split(':');
        const port = parseInt(portStr, 10) || 9100;
        device = new Network(ip, port);
      } else {
        throw new Error('Invalid connection type or missing network address');
      }

      const printer = new escpos.Printer(device);

      device.open((err: Error | null) => {
        if (err) {
          reject(new Error(`Failed to open printer: ${err.message}`));
          return;
        }

        try {
          printer.font('a').align('lt').style('normal');

          for (const line of receiptLines) {
            printer.text(line);
          }

          printer.cut().close(() => {
            resolve();
          });
        } catch (printErr: any) {
          reject(new Error(`Print error: ${printErr.message}`));
        }
      });
    } catch (setupErr: any) {
      reject(new Error(`Printer setup error: ${setupErr.message}`));
    }
  });
}
