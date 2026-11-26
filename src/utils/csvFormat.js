// Pure CSV helpers (no browser APIs), so they can be unit-tested in Node.

/** Escapes a CSV cell; prefixes formula-like values to prevent CSV injection in spreadsheets. */
export function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Builds CSV text (CRLF line endings) from column definitions and rows. */
export function toCsv(columns, rows) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(c.format ? c.format(row[c.key], row) : row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

/** Paise → plain rupee number for CSVs (no symbol, two decimals). */
export const rupeesCell = (paise) => (paise / 100).toFixed(2);
