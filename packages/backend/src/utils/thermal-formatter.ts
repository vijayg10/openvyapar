// Thermal receipt data is returned as JSON for the frontend to render with CSS
// The actual formatting is done by the ThermalReceipt React component
// This utility is a placeholder for any server-side receipt formatting if needed

export function formatThermalLine(left: string, right: string, width = 48): string {
  const spaces = width - left.length - right.length;
  return left + ' '.repeat(Math.max(1, spaces)) + right;
}

export function formatDivider(width = 48): string {
  return '-'.repeat(width);
}
