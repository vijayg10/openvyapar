export interface ColumnDefinition {
  key: string;
  header: string;
  transform?: (value: unknown) => string;
}

/**
 * Generate a CSV string from an array of objects and column definitions.
 */
export function generateCsv(data: Record<string, unknown>[], columns: ColumnDefinition[]): string {
  const header = columns.map((col) => escapeCsvField(col.header)).join(',');

  const rows = data.map((row) =>
    columns
      .map((col) => {
        const value = row[col.key];
        if (col.transform) {
          return escapeCsvField(col.transform(value));
        }
        return escapeCsvField(String(value ?? ''));
      })
      .join(','),
  );

  return [header, ...rows].join('\n');
}

function escapeCsvField(field: string): string {
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}
