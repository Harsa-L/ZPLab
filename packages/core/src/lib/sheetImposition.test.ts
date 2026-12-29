import { describe, expect, it } from "vitest";
import { planSheetImposition, type SheetLayoutSettings } from "./sheetImposition";

const settings: SheetLayoutSettings = {
  size: "a4",
  orientation: "portrait",
  marginMm: 5,
  gapMm: 2,
};

describe("planSheetImposition", () => {
  it("fills sheets row-major and starts a new sheet after its capacity", () => {
    const result = planSheetImposition(50, 30, 28, settings);

    expect(result).toMatchObject({
      ok: true,
      plan: {
        pageWidthMm: 210,
        pageHeightMm: 297,
        columns: 3,
        rows: 9,
        labelsPerSheet: 27,
        sheetCount: 2,
      },
    });
    if (!result.ok) throw new Error("expected a valid plan");
    expect(result.plan.placements[0]).toMatchObject({ labelIndex: 0, pageIndex: 0, xMm: 5, yMm: 5 });
    expect(result.plan.placements[2]).toMatchObject({ labelIndex: 2, pageIndex: 0, xMm: 109, yMm: 5 });
    expect(result.plan.placements[3]).toMatchObject({ labelIndex: 3, pageIndex: 0, xMm: 5, yMm: 37 });
    expect(result.plan.placements[27]).toMatchObject({ labelIndex: 27, pageIndex: 1, xMm: 5, yMm: 5 });
  });

  it("rotates the sheet dimensions for landscape without rotating the labels", () => {
    const result = planSheetImposition(50, 30, 1, { ...settings, orientation: "landscape" });

    expect(result).toMatchObject({
      ok: true,
      plan: { pageWidthMm: 297, pageHeightMm: 210, columns: 5, rows: 6 },
    });
    if (!result.ok) throw new Error("expected a valid plan");
    expect(result.plan.placements[0]).toMatchObject({ xMm: 5, yMm: 5, widthMm: 50, heightMm: 30 });
  });

  it("rejects invalid dimensions, settings and labels that cannot fit", () => {
    expect(planSheetImposition(0, 30, 1, settings)).toEqual({ ok: false, error: "invalid_input" });
    expect(planSheetImposition(50, 30, 1, { ...settings, gapMm: -1 })).toEqual({
      ok: false,
      error: "invalid_settings",
    });
    expect(planSheetImposition(300, 30, 1, settings)).toEqual({
      ok: false,
      error: "label_does_not_fit",
    });
  });
});
