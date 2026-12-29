export const SHEET_SIZES = {
  a4: { widthMm: 210, heightMm: 297 },
  a3: { widthMm: 297, heightMm: 420 },
  letter: { widthMm: 215.9, heightMm: 279.4 },
} as const;

export type SheetSize = keyof typeof SHEET_SIZES;
export type SheetOrientation = "portrait" | "landscape";

export interface SheetLayoutSettings {
  size: SheetSize;
  orientation: SheetOrientation;
  marginMm: number;
  gapMm: number;
}

export interface SheetLabelPlacement {
  labelIndex: number;
  pageIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface SheetImpositionPlan {
  pageWidthMm: number;
  pageHeightMm: number;
  columns: number;
  rows: number;
  labelsPerSheet: number;
  sheetCount: number;
  placements: SheetLabelPlacement[];
}

export type SheetImpositionResult =
  | { ok: true; plan: SheetImpositionPlan }
  | { ok: false; error: "invalid_input" | "invalid_settings" | "label_does_not_fit" };

/** Places each label at its physical size, filling rows left-to-right and sheets in order. */
export function planSheetImposition(
  labelWidthMm: number,
  labelHeightMm: number,
  labelCount: number,
  settings: SheetLayoutSettings,
): SheetImpositionResult {
  if (
    !Number.isFinite(labelWidthMm) ||
    labelWidthMm <= 0 ||
    !Number.isFinite(labelHeightMm) ||
    labelHeightMm <= 0 ||
    !Number.isInteger(labelCount) ||
    labelCount <= 0
  ) {
    return { ok: false, error: "invalid_input" };
  }
  if (!Number.isFinite(settings.marginMm) || settings.marginMm < 0 || !Number.isFinite(settings.gapMm) || settings.gapMm < 0) {
    return { ok: false, error: "invalid_settings" };
  }

  const size = SHEET_SIZES[settings.size];
  if (!size || (settings.orientation !== "portrait" && settings.orientation !== "landscape")) {
    return { ok: false, error: "invalid_settings" };
  }
  const pageWidthMm = settings.orientation === "portrait" ? size.widthMm : size.heightMm;
  const pageHeightMm = settings.orientation === "portrait" ? size.heightMm : size.widthMm;
  const availableWidthMm = pageWidthMm - 2 * settings.marginMm;
  const availableHeightMm = pageHeightMm - 2 * settings.marginMm;
  if (availableWidthMm <= 0 || availableHeightMm <= 0) {
    return { ok: false, error: "label_does_not_fit" };
  }

  const columns = Math.floor((availableWidthMm + settings.gapMm + 1e-9) / (labelWidthMm + settings.gapMm));
  const rows = Math.floor((availableHeightMm + settings.gapMm + 1e-9) / (labelHeightMm + settings.gapMm));
  if (columns < 1 || rows < 1) return { ok: false, error: "label_does_not_fit" };

  const labelsPerSheet = columns * rows;
  const sheetCount = Math.ceil(labelCount / labelsPerSheet);
  const placements = Array.from({ length: labelCount }, (_, labelIndex): SheetLabelPlacement => {
    const position = labelIndex % labelsPerSheet;
    const column = position % columns;
    const row = Math.floor(position / columns);
    return {
      labelIndex,
      pageIndex: Math.floor(labelIndex / labelsPerSheet),
      xMm: settings.marginMm + column * (labelWidthMm + settings.gapMm),
      yMm: settings.marginMm + row * (labelHeightMm + settings.gapMm),
      widthMm: labelWidthMm,
      heightMm: labelHeightMm,
    };
  });

  return {
    ok: true,
    plan: { pageWidthMm, pageHeightMm, columns, rows, labelsPerSheet, sheetCount, placements },
  };
}
