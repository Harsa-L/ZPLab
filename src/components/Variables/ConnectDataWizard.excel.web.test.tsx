// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, act } from '@testing-library/react';
import { useLabelStore } from '../../store/labelStore';
import { fallbackTranslations as en } from '../../locales';
import type * as platform from '../../lib/platform';

const excelMocks = vi.hoisted(() => ({
  loadSheet: vi.fn(),
}));

vi.mock('../../lib/platform', async (orig) => ({
  ...(await orig<typeof platform>()),
  isDesktopShell: false,
}));
vi.mock('../../lib/excel', () => ({
  EXCEL_FILTER: { name: 'Excel', extensions: ['xlsx', 'xlsm', 'xls', 'ods'], mimeType: 'application/vnd.ms-excel' },
  MAX_EXCEL_FILE_BYTES: 100 * 1024 * 1024,
  readExcelWorkbook: vi.fn(async () => ({
    sheets: ['Products'],
    loadSheet: excelMocks.loadSheet,
  })),
}));

const { ConnectDataWizard } = await import('./ConnectDataWizard');
const { readExcelWorkbook } = await import('../../lib/excel');

afterEach(cleanup);

describe('ConnectDataWizard Excel (web)', () => {
  afterEach(() => excelMocks.loadSheet.mockReset());

  it('opens a browser file picker and imports the selected worksheet', async () => {
    excelMocks.loadSheet.mockReturnValue({
      headers: ['sku'],
      rows: [['A1']],
      source: {
        kind: 'excel',
        filename: 'products.xls',
        sheet: 'Products',
        importedAt: '2026-01-01T00:00:00Z',
        rowCount: 1,
        truncated: false,
      },
    });
    act(() => {
      useLabelStore.setState({ dataset: null, variables: [], columnMapping: null } as never);
    });
    const { container, findByText, getByText } = render(<ConnectDataWizard />);
    const excelButton = getByText(en.connectData.excel).closest('button');
    expect(excelButton?.disabled).toBe(false);
    fireEvent.click(excelButton!);

    const input = container.querySelector<HTMLInputElement>('input[accept*=".xlsx"]');
    expect(input).not.toBeNull();
    const file = new File(['workbook'], 'products.xls');
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => new Uint8Array([1]).buffer,
    });
    fireEvent.change(input!, { target: { files: [file] } });

    await findByText(en.variables.excelSheetLabel);
    await act(async () => {
      fireEvent.click(getByText(en.variables.dbLoad));
    });
    await findByText(en.connectData.finish);
    expect(excelMocks.loadSheet).toHaveBeenCalledWith('Products', true);
  });

  it('keeps Excel enabled in the browser and does not show a desktop-only note', async () => {
    const { getByText } = render(<ConnectDataWizard />);
    const excelButton = getByText(en.connectData.excel).closest('button');
    expect(excelButton?.disabled).toBe(false);
    expect(excelButton?.textContent).not.toContain(en.connectData.desktopOnly);
  });

  it('rejects oversized browser files before reading them', async () => {
    act(() => {
      useLabelStore.setState({
        dataset: null,
        variables: [],
        columnMapping: null,
        userError: null,
      } as never);
    });
    const { container } = render(<ConnectDataWizard />);
    const input = container.querySelector<HTMLInputElement>('input[accept*=".xlsx"]')!;
    const file = new File(['x'], 'large.xlsx');
    const arrayBuffer = vi.fn(async () => new Uint8Array([1]).buffer);
    Object.defineProperty(file, 'size', { value: 100 * 1024 * 1024 + 1 });
    Object.defineProperty(file, 'arrayBuffer', { value: arrayBuffer });
    vi.mocked(readExcelWorkbook).mockClear();

    fireEvent.change(input, { target: { files: [file] } });

    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(vi.mocked(readExcelWorkbook)).not.toHaveBeenCalled();
    expect(useLabelStore.getState().userError?.message).toContain('100 MB');
  });
});
