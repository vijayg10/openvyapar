import USB from 'escpos-usb';

export interface PrinterInfo {
  type: 'usb' | 'network';
  name: string;
  address?: string;
}

export function discoverUSBPrinters(): PrinterInfo[] {
  try {
    const devices = USB.findPrinter();
    return devices.map((d: any, i: number) => ({
      type: 'usb' as const,
      name: `USB Printer ${i + 1}`,
    }));
  } catch {
    return [];
  }
}

export function getNetworkPrinter(ip: string, port = 9100): PrinterInfo {
  return {
    type: 'network',
    name: `Network Printer (${ip}:${port})`,
    address: `${ip}:${port}`,
  };
}
