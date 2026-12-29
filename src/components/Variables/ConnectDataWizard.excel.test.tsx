// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, act, waitFor } from '@testing-library/react';
import { useLabelStore } from '../../store/labelStore';
import { fallbackTranslations as en } from '../../locales';
import { EXCEL_DATASET } from './wizardTestFixtures';
import type * as platform from '../../lib/platform';

const excelMocks = vi.hoisted(() => ({
  loadSheet: vi.fn(),
}));

vi.mock('../../lib/platform', async (orig) => ({
  ...(await orig<typeof platform>()),
  isDesktopShell: true,
}));
vi.mock('../../lib/fileDialogs', async (orig) => ({
  ...(await orig()),
  pickFileBytes: vi.fn(async () => ({ name: 'f.xlsx', bytes: new Uint8Array([1]) })),
}));
vi.mock('../../lib/excel', () => ({
  EXCEL_FILTER: { name: 'Excel', extensions: ['xlsx', 'xlsm', 'xls', 'ods'], mimeType: 'application/vnd.ms-excel' },
  MAX_EXCEL_FILE_BYTES: 100 * 1024 * 1024,
  readExcelWorkbook: vi.fn(async () => ({
    sheets: ['Sheet1', 'Sheet2'],
    loadSheet: excelMocks.loadSheet,
  })),
}));

const { ConnectDataWizard } = await import('./ConnectDataWizard');

afterEach(cleanup);

describe('ConnectDataWizard Excel (desktop)', () => {
  afterEach(() => excelMocks.loadSheet.mockReset());

  it('advances to mapping after picking a worksheet', async () => {
    excelMocks.loadSheet.mockImplementation((sheet: string, hasHeaderRow: boolean) => ({
      headers: hasHeaderRow ? ['sku', 'price'] : ['Column 1', 'Column 2'],
      rows: [['A1', '9.99']],
      source: {
        kind: 'excel',
        filename: 'f.xlsx',
        sheet,
        importedAt: '2026-01-01T00:00:00Z',
        rowCount: 1,
        truncated: false,
      },
    }));
    act(() => {
      useLabelStore.setState({ dataset: null, variables: [], columnMapping: null } as never);
    });
    const { getByText, findByText } = render(<ConnectDataWizard />);
    await act(async () => {
      fireEvent.click(getByText(en.connectData.excel));
    });
    await findByText(en.variables.excelSheetLabel);
    await act(async () => {
      fireEvent.click(getByText(en.variables.dbLoad));
    });
    await findByText(en.connectData.finish);
    expect(excelMocks.loadSheet).toHaveBeenCalledWith('Sheet1', true);
  });

  it('supports headerless worksheets when the header checkbox is cleared', async () => {
    excelMocks.loadSheet.mockImplementation((sheet: string, hasHeaderRow: boolean) => ({
      headers: hasHeaderRow ? ['sku', 'price'] : ['Column 1', 'Column 2'],
      rows: [['sku', 'price'], ['A1', '9.99']],
      source: {
        kind: 'excel',
        filename: 'f.xlsx',
        sheet,
        importedAt: '2026-01-01T00:00:00Z',
        rowCount: 2,
        truncated: false,
      },
    }));
    act(() => {
      useLabelStore.setState({ dataset: null, variables: [], columnMapping: null } as never);
    });
    const { getByLabelText, getByText, findByText } = render(<ConnectDataWizard />);
    await act(async () => {
      fireEvent.click(getByText(en.connectData.excel));
    });
    const headerToggle = await waitFor(() => getByLabelText(en.variables.csvHasHeaderRow));
    expect((headerToggle as HTMLInputElement).checked).toBe(true);
    fireEvent.click(headerToggle);
    await act(async () => {
      fireEvent.click(getByText(en.variables.dbLoad));
    });
    await findByText(en.connectData.finish);
    expect(excelMocks.loadSheet).toHaveBeenCalledWith('Sheet1', false);
    expect(useLabelStore.getState().dataset?.headers).toEqual(['Column 1', 'Column 2']);
  });

  it('cancelling the sheet modal keeps the old dataset and stays on source despite the token bump', async () => {
    // cancelExcelImport bumps the token (invalidateDatasetFetches); the bump
    // must not read as a wizard load against this pre-existing dataset.
    act(() => {
      useLabelStore.setState({ dataset: EXCEL_DATASET, variables: [], columnMapping: null } as never);
    });
    const { getByText, queryByText } = render(<ConnectDataWizard />);
    await act(async () => {
      fireEvent.click(getByText(en.connectData.excel));
    });
    await waitFor(() => getByText(en.variables.excelSheetLabel));
    await act(async () => {
      fireEvent.click(getByText(en.variables.cancel));
    });
    getByText(en.connectData.chooseSource);
    expect(queryByText(en.connectData.finish)).toBeNull();
  });
});
