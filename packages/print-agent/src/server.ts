import express from 'express';
import cors from 'cors';
import { discoverUSBPrinters, getNetworkPrinter } from './discovery';
import { buildReceipt, type ReceiptData, type PaperWidth } from './printer';
import { addJob, getJobStatus, getQueueStatus } from './queue';

const app = express();
const PORT = 8899;

// CORS restricted to localhost origins
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1')
      ) {
        callback(null, true);
      } else {
        callback(new Error('CORS not allowed from this origin'));
      }
    },
  }),
);

app.use(express.json({ limit: '1mb' }));

// POST /print - accept receipt JSON, add to print queue
app.post('/print', (req, res) => {
  try {
    const {
      receipt,
      paperWidth = '80mm',
      connectionType = 'usb',
      networkAddress,
    } = req.body as {
      receipt: ReceiptData;
      paperWidth?: PaperWidth;
      connectionType?: 'usb' | 'network';
      networkAddress?: string;
    };

    if (!receipt) {
      res.status(400).json({ success: false, error: 'Missing receipt data' });
      return;
    }

    if (!receipt.store_name || !receipt.invoice_number || !receipt.items) {
      res.status(400).json({
        success: false,
        error: 'Receipt must include store_name, invoice_number, and items',
      });
      return;
    }

    const receiptLines = buildReceipt(receipt, paperWidth);
    const jobId = addJob(receiptLines, connectionType, networkAddress);

    res.json({ success: true, jobId });
  } catch (err: any) {
    console.error('Print error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /print/:jobId - get print job status
app.get('/print/:jobId', (req, res) => {
  const job = getJobStatus(req.params.jobId);
  if (!job) {
    res.status(404).json({ success: false, error: 'Job not found' });
    return;
  }
  res.json({ success: true, job });
});

// GET /printers - list detected printers
app.get('/printers', (req, res) => {
  try {
    const usbPrinters = discoverUSBPrinters();
    const networkIp = req.query.networkIp as string | undefined;
    const networkPort = req.query.networkPort
      ? parseInt(req.query.networkPort as string, 10)
      : undefined;

    const printers = [...usbPrinters];
    if (networkIp) {
      printers.push(getNetworkPrinter(networkIp, networkPort));
    }

    res.json({ success: true, printers });
  } catch (err: any) {
    console.error('Printer discovery error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /status - health check
app.get('/status', (_req, res) => {
  const queueStatus = getQueueStatus();
  res.json({
    success: true,
    status: 'running',
    version: '1.0.0',
    virtualMode: !!process.env.VIRTUAL_PRINTER,
    queue: queueStatus,
  });
});

app.listen(PORT, () => {
  console.log(`Print Agent running on http://localhost:${PORT}`);
  if (process.env.VIRTUAL_PRINTER) {
    console.log('Virtual printer mode is ENABLED - output will be logged to console');
  }
});
