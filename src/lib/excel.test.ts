import { describe, expect, it } from 'vitest';
import * as XLSX from '@e965/xlsx';
import { strToU8, zipSync } from 'fflate';
import { EXCEL_FILTER, readExcelWorkbook } from './excel';

function workbookBytes(bookType: 'xlsx' | 'xls' | 'ods', worksheet = sampleSheet()): Uint8Array {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
  return new Uint8Array(XLSX.write(workbook, { bookType, type: 'array' }));
}

function sampleSheet(): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet([
    ['SKU', 'Price'],
    ['A1', 12],
    ['B2', 7],
  ]);
}

describe('Excel workbook import', () => {
  it('offers the same workbook formats on web and desktop', () => {
    expect(EXCEL_FILTER.extensions).toEqual(['xlsx', 'xlsm', 'xls', 'ods']);
  });

  it.each(['xlsx', 'xls', 'ods'] as const)('reads %s worksheets', async (bookType) => {
    const workbook = await readExcelWorkbook(workbookBytes(bookType), `products.${bookType}`);
    expect(workbook.sheets).toEqual(['Products']);
    expect(workbook.loadSheet('Products', true).rows).toEqual([['A1', '12'], ['B2', '7']]);
  });

  it.each(['xlsx', 'xls'] as const)('preserves displayed number and date formats from %s cells', async (bookType) => {
    const worksheet = sampleSheet();
    worksheet.A2 = { t: 'n', v: 7, z: '000000' };
    worksheet.B2 = { t: 'n', v: 1.2, z: '0.00' };
    worksheet.C1 = { t: 's', v: 'Date' };
    worksheet.D1 = { t: 's', v: 'Formula' };
    worksheet.E1 = { t: 's', v: 'Uncalculated formula' };
    worksheet.C2 = { t: 'n', v: 45292, z: 'yyyy-mm-dd' };
    worksheet.D2 = { t: 'n', v: 12, f: '6+6', z: '0.00' };
    worksheet.E2 = { t: 'n', f: '1+1', z: '0.00' };
    worksheet['!ref'] = 'A1:E3';

    const workbook = await readExcelWorkbook(workbookBytes(bookType, worksheet), `products.${bookType}`);
    expect(workbook.loadSheet('Products', true).rows[0]).toEqual([
      '000007',
      '1.20',
      '2024-01-01',
      '12.00',
      '',
    ]);
  });

  it('applies numeric formats to ODS cells instead of returning raw values', async () => {
    const worksheet = sampleSheet();
    worksheet.B2 = { t: 'n', v: 1.2, z: '0.00' };
    const workbook = await readExcelWorkbook(workbookBytes('ods', worksheet), 'products.ods');
    expect(workbook.loadSheet('Products', true).rows[0]).toEqual(['A1', '1.20']);
  });

  it('normalizes ODS date values to ISO text', async () => {
    const worksheet = sampleSheet();
    worksheet.C1 = { t: 's', v: 'Date' };
    worksheet.D1 = { t: 's', v: 'Date and time' };
    worksheet.C2 = { t: 'n', v: 45292, z: 'yyyy-mm-dd' };
    worksheet.D2 = { t: 'n', v: 45292.5, z: 'yyyy-mm-dd hh:mm' };
    worksheet['!ref'] = 'A1:D3';

    const workbook = await readExcelWorkbook(workbookBytes('ods', worksheet), 'dates.ods');
    expect(workbook.loadSheet('Products', true).rows[0]).toEqual([
      'A1',
      '12',
      '2024-01-01',
      '2024-01-01T12:00:00',
    ]);
  });

  it('can treat the first used row as data and synthesizes stable headers', async () => {
    const workbook = await readExcelWorkbook(workbookBytes('xlsx'), 'products.xlsx');
    const dataset = workbook.loadSheet('Products', false);
    expect(dataset.headers).toEqual(['Column 1', 'Column 2']);
    expect(dataset.rows[0]).toEqual(['SKU', 'Price']);
  });

  it('limits imported rows to 100,000 and reports truncation', async () => {
    const worksheet = XLSX.utils.aoa_to_sheet(
      Array.from({ length: 100_002 }, (_, index) => [index === 0 ? 'SKU' : `P${index}`]),
    );
    const workbook = await readExcelWorkbook(workbookBytes('xlsx', worksheet), 'large.xlsx');
    const dataset = workbook.loadSheet('Products', true);
    expect(dataset.rows).toHaveLength(100_000);
    expect(dataset.source).toMatchObject({ rowCount: 100_000, truncated: true });
  });

  it('does not treat formatted-only worksheet dimensions as data rows', async () => {
    const worksheet = sampleSheet();
    worksheet['!ref'] = 'A1:B10';
    const workbook = await readExcelWorkbook(workbookBytes('xlsx', worksheet), 'formatted.xlsx');
    const dataset = workbook.loadSheet('Products', true);
    expect(dataset.rows).toEqual([['A1', '12'], ['B2', '7']]);
    expect(dataset.source).toMatchObject({ kind: 'excel', truncated: false });
  });

  it('rejects zip expansion bombs before parsing worksheet contents', async () => {
    const bytes = zipSync({ 'data.txt': strToU8('x') });
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let centralDirectoryOffset = -1;
    for (let offset = 0; offset < bytes.length - 4; offset++) {
      if (view.getUint32(offset, true) === 0x02014b50) {
        centralDirectoryOffset = offset;
        break;
      }
    }
    expect(centralDirectoryOffset).toBeGreaterThanOrEqual(0);
    view.setUint32(22, 300 * 1024 * 1024, true);
    view.setUint32(centralDirectoryOffset + 24, 300 * 1024 * 1024, true);

    await expect(readExcelWorkbook(bytes, 'oversized.xlsx')).rejects.toThrow('256 MB');
  });
});
