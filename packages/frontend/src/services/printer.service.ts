const PRINT_AGENT_URL = 'http://localhost:8899';

export interface PrinterConfig {
  connectionType: 'usb' | 'network';
  networkIp: string;
  networkPort: number;
  paperWidth: '58mm' | '80mm';
  autoPrint: boolean;
}

const DEFAULT_CONFIG: PrinterConfig = {
  connectionType: 'usb',
  networkIp: '',
  networkPort: 9100,
  paperWidth: '80mm',
  autoPrint: false,
};

const STORAGE_KEY = 'printer_config';

export function getPrinterConfig(): PrinterConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(stored) };
    }
  } catch {
    // ignore parse errors
  }
  return { ...DEFAULT_CONFIG };
}

export function savePrinterConfig(config: PrinterConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export interface PrintReceiptPayload {
  store_name: string;
  store_address?: string;
  gstin?: string;
  invoice_number: string;
  date: string;
  cashier?: string;
  customer_name?: string;
  customer_phone?: string;
  items: Array<{
    name: string;
    quantity: number;
    unit_price: number;
    total: number;
    hsn?: string;
  }>;
  subtotal: number;
  taxes: Array<{
    label: string;
    rate: number;
    amount: number;
  }>;
  discount?: number;
  total: number;
  payments: Array<{
    method: string;
    amount: number;
    reference?: string;
  }>;
  footer_text?: string;
  barcode?: string;
}

export interface PrintResult {
  success: boolean;
  jobId?: string;
  error?: string;
}

export interface PrinterInfo {
  type: 'usb' | 'network';
  name: string;
  address?: string;
}

export interface AgentStatus {
  success: boolean;
  status: string;
  version: string;
  virtualMode: boolean;
  queue: {
    total: number;
    queued: number;
    printing: number;
    completed: number;
    failed: number;
  };
}

async function agentFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${PRINT_AGENT_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string> | undefined),
      },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Print agent returned status ${response.status}`);
    }

    return (await response.json()) as T;
  } catch (err: any) {
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new Error(
        'Print agent is not running. Please start the print agent on port 8899.',
      );
    }
    throw err;
  }
}

export async function printReceipt(data: PrintReceiptPayload): Promise<PrintResult> {
  const config = getPrinterConfig();
  const networkAddress =
    config.connectionType === 'network' && config.networkIp
      ? `${config.networkIp}:${config.networkPort}`
      : undefined;

  return agentFetch<PrintResult>('/print', {
    method: 'POST',
    body: JSON.stringify({
      receipt: data,
      paperWidth: config.paperWidth,
      connectionType: config.connectionType,
      networkAddress,
    }),
  });
}

export async function getConnectedPrinters(): Promise<PrinterInfo[]> {
  const config = getPrinterConfig();
  const params = new URLSearchParams();
  if (config.connectionType === 'network' && config.networkIp) {
    params.set('networkIp', config.networkIp);
    params.set('networkPort', String(config.networkPort));
  }

  const queryString = params.toString();
  const url = queryString ? `/printers?${queryString}` : '/printers';
  const result = await agentFetch<{ success: boolean; printers: PrinterInfo[] }>(url);
  return result.printers;
}

export async function getAgentStatus(): Promise<AgentStatus> {
  return agentFetch<AgentStatus>('/status');
}
