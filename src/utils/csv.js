import { saveBlob } from './download';
import { toCsv, rupeesCell } from './csvFormat';

/**
 * Downloads rows as a CSV file (UTF-8 with BOM so Excel shows ₹ and names correctly).
 * @param {string} filename
 * @param {Array<{ key: string, label: string, format?: (v:any, row:object)=>any }>} columns
 * @param {object[]} rows
 */
export function downloadCsv(filename, columns, rows) {
  const blob = new Blob([`﻿${toCsv(columns, rows)}`], { type: 'text/csv;charset=utf-8' });
  saveBlob(blob, filename);
}

export { rupeesCell };
