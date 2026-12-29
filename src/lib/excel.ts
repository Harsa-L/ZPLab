import { unzipSync } from 'fflate';
import type { CellObject, Range, WorkBook, WorkSheet } from '@e965/xlsx';
import type * as XLSX from '@e965/xlsx';
import type { DatasetInput } from '@zplab/core/types/DataSource';
import type { FileFilter } from './fileDialogs';

type XlsxNamespace = typeof XLSX;

export const EXCEL_FILTER: FileFilter = {
  name: 'Excel',
  extensions: ['xlsx', 'xlsm', 'xls', 'ods'],
  mimeType: 'application/vnd.ms-excel',
};

export const MAX_EXCEL_FILE_BYTES = 100 * 1024 * 1024;
const MAX_EXCEL_UNCOMPRESSED_BYTES = 256 * 1024 * 1024;
const MAX_EXCEL_ROWS = 100_000;

export interface ExcelWorkbook {
  sheets: string[];
  loadSheet: (sheetName: string, hasHeaderRow: boolean) => DatasetInput;
}

function checkWorkbookSize(bytes: Uint8Array): void {
  if (bytes.byteLength > MAX_EXCEL_FILE_BYTES) {
    throw new Error('The Excel file exceeds the 100 MB limit.');
  }

  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return;

  let uncompressedBytes = 0;
  unzipSync(bytes, {
    filter: (entry) => {
      uncompressedBytes += entry.originalSize;
      if (uncompressedBytes > MAX_EXCEL_UNCOMPRESSED_BYTES) {
        throw new Error('The Excel file expands beyond the 256 MB uncompressed limit.');
      }
      return false;
    },
  });
}

function cellText(
  xlsx: XlsxNamespace,
  worksheet: WorkSheet,
  row: number,
  column: number,
  isOds: boolean,
): string {
  const cell = worksheet[xlsx.utils.encode_cell({ r: row, c: column })] as
    | CellObject
    | undefined;
  if (!cell || cell.v == null || cell.t === 'z') return '';
  if (isOds && cell.t === 'd' && cell.v instanceof Date && !Number.isNaN(cell.v.valueOf())) {
    const date = cell.v;
    const dateText = `${date.getFullYear().toString().padStart(4, '0')}-${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
    const hasTime =
      date.getHours() !== 0 ||
      date.getMinutes() !== 0 ||
      date.getSeconds() !== 0 ||
      date.getMilliseconds() !== 0;
    if (!hasTime) return dateText;
    const timeText = [date.getHours(), date.getMinutes(), date.getSeconds()]
      .map((part) => part.toString().padStart(2, '0'))
      .join(':');
    const milliseconds = date.getMilliseconds();
    return `${dateText}T${timeText}${milliseconds ? `.${milliseconds.toString().padStart(3, '0')}` : ''}`;
  }
  return xlsx.utils.format_cell({ ...cell, w: undefined });
}

function usedCellRange(xlsx: XlsxNamespace, worksheet: WorkSheet): Range | null {
  let startRow = Number.POSITIVE_INFINITY;
  let startColumn = Number.POSITIVE_INFINITY;
  let endRow = -1;
  let endColumn = -1;

  for (const [address, value] of Object.entries(worksheet)) {
    if (address.startsWith('!')) continue;
    const cell = value as CellObject;
    if ((cell.v == null || cell.v === '') && !cell.f) continue;
    const { r, c } = xlsx.utils.decode_cell(address);
    startRow = Math.min(startRow, r);
    startColumn = Math.min(startColumn, c);
    endRow = Math.max(endRow, r);
    endColumn = Math.max(endColumn, c);
  }

  if (endRow < 0) return null;
  return {
    s: { r: startRow, c: startColumn },
    e: { r: endRow, c: endColumn },
  };
}

function sheetToDataset(
  xlsx: XlsxNamespace,
  workbook: WorkBook,
  filename: string,
  sheetName: string,
  hasHeaderRow: boolean,
): DatasetInput {
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) throw new Error(`Worksheet not found: ${sheetName}`);
  const isOds = filename.toLowerCase().endsWith('.ods');
  const range = usedCellRange(xlsx, worksheet);
  if (!range) throw new Error(`Worksheet is empty: ${sheetName}`);
  const width = range.e.c - range.s.c + 1;
  if (width <= 0) throw new Error(`Worksheet has no columns: ${sheetName}`);

  const dataStartRow = range.s.r + (hasHeaderRow ? 1 : 0);
  const availableRows = Math.max(0, range.e.r - dataStartRow + 1);
  const rowCount = Math.min(availableRows, MAX_EXCEL_ROWS);
  const headers = hasHeaderRow
    ? Array.from({ length: width }, (_, index) => {
        const value = cellText(xlsx, worksheet, range.s.r, range.s.c + index, isOds);
        return value.trim() ? value : `Column ${range.s.c + index + 1}`;
      })
    : Array.from({ length: width }, (_, index) => `Column ${index + 1}`);
  const rows = Array.from({ length: rowCount }, (_, rowIndex) =>
    Array.from({ length: width }, (_, columnIndex) =>
    cellText(xlsx, worksheet, dataStartRow + rowIndex, range.s.c + columnIndex, isOds),
    ),
  );

  return {
    headers,
    rows,
    source: {
      kind: 'excel',
      filename,
      sheet: sheetName,
      importedAt: new Date().toISOString(),
      rowCount: rows.length,
      truncated: availableRows > MAX_EXCEL_ROWS,
    },
  };
}

/** Read a workbook once, then expose worksheets as formatted, bounded datasets. */
export async function readExcelWorkbook(
  bytes: Uint8Array,
  filename: string,
): Promise<ExcelWorkbook> {
  checkWorkbookSize(bytes);
  const xlsx = await import('@e965/xlsx');
  if (filename.toLowerCase().endsWith('.xls')) {
    const codepage = await import('@e965/xlsx/dist/cpexcel.full.mjs');
    xlsx.set_cptable(codepage);
  }
  const workbook = xlsx.read(bytes, {
    type: 'array',
    cellDates: true,
    cellNF: true,
    cellText: true,
  });
  if (workbook.SheetNames.length === 0) {
    throw new Error('The Excel file contains no worksheets.');
  }

  return {
    sheets: workbook.SheetNames,
    loadSheet: (sheetName, hasHeaderRow) =>
      sheetToDataset(xlsx, workbook, filename, sheetName, hasHeaderRow),
  };
}
