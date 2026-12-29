import { useRef, useState, type ChangeEvent } from 'react';
import { useLabelStore } from '../store/labelStore';
import { loadFetchedDataset, currentDataContext, isCurrentDataContext } from '../store/datasetActions';
import { EXCEL_FILTER, MAX_EXCEL_FILE_BYTES, readExcelWorkbook, type ExcelWorkbook } from '../lib/excel';
import { pickFileBytes, pickViaMenu } from '../lib/fileDialogs';
import { formatTemplate } from '../lib/formatTemplate';
import { useT } from './useT';

export interface PendingExcelImport {
  filename: string;
  sheets: string[];
  workbook: ExcelWorkbook;
  /** datasetFetchToken at pick time, see isCurrentDataContext. A stale token
   *  leaves the sheet uncommitted. */
  token: number;
}

/** Cross-platform Excel import: read the picked workbook, choose a worksheet,
 *  then commit like the other tabular sources. */
export function useExcelImportActions() {
  const t = useT();
  const setUserError = useLabelStore((s) => s.setUserError);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [pendingExcel, setPendingExcel] = useState<PendingExcelImport | null>(null);

  const fail = (e: unknown) =>
    setUserError(formatTemplate(t.variables.excelReadErrorFmt, { error: String(e) }));

  const prepareWorkbook = async (filename: string, bytes: Uint8Array, token: number) => {
    if (!isCurrentDataContext(token)) return;
    try {
      const workbook = await readExcelWorkbook(bytes, filename);
      if (!isCurrentDataContext(token)) return;
      setPendingExcel({ filename, sheets: workbook.sheets, workbook, token });
    } catch (e) {
      fail(e);
    }
  };

  const handleExcelImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;

    const token = currentDataContext();
    if (file.size > MAX_EXCEL_FILE_BYTES) {
      fail(new Error('The Excel file exceeds the 100 MB limit.'));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await prepareWorkbook(file.name, bytes, token);
    } catch (e) {
      fail(e);
    }
  };

  const openExcelPicker = () => {
    // Sample before opening either picker so a document change during file IO
    // or workbook parsing invalidates this import.
    const token = currentDataContext();
    pickViaMenu(
      excelInputRef,
      () => pickFileBytes(EXCEL_FILTER, MAX_EXCEL_FILE_BYTES),
      ({ name, bytes }) => void prepareWorkbook(name, bytes, token),
      fail,
    );
  };

  const loadSheet = async (sheet: string, hasHeaderRow: boolean): Promise<boolean> => {
    if (!pendingExcel) return false;
    // Dialog opened against an older context (a dataset loaded or the document
    // was replaced since the pick): drop it instead of loading into the new one.
    if (!isCurrentDataContext(pendingExcel.token)) {
      setPendingExcel(null);
      return false;
    }
    try {
      const applied = await loadFetchedDataset(() =>
        Promise.resolve(pendingExcel.workbook.loadSheet(sheet, hasHeaderRow)),
      );
      if (applied) setPendingExcel(null);
      return applied;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  const cancelExcelImport = () => {
    useLabelStore.getState().invalidateDatasetFetches();
    setPendingExcel(null);
  };

  return {
    excelInputRef,
    handleExcelImport,
    openExcelPicker,
    pendingExcel,
    loadSheet,
    cancelExcelImport,
  };
}
