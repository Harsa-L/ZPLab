import { describe, expect, it } from "vitest";
import {
  baselineShiftDots,
  cssFontFamily,
  pointSpacingToDots,
  transformText,
} from "@zplab/core/lib/textTypography";

describe("text typography helpers", () => {
  it("applies casing without mutating source text", () => {
    expect(transformText("lot 12 label", "uppercase")).toBe("LOT 12 LABEL");
    expect(transformText("LOT 12 LABEL", "lowercase")).toBe("lot 12 label");
    expect(transformText("lot 12 label", "capitalize")).toBe("Lot 12 Label");
    expect(transformText("lot 12 label", "none")).toBe("lot 12 label");
  });

  it("keeps point-based offsets and tracking physical across printer densities", () => {
    expect(pointSpacingToDots(1, 12) - pointSpacingToDots(1, 8)).toBeCloseTo(25.4 / 72 * 4);
    expect(baselineShiftDots("superscript", undefined, 40, 8)).toBe(14);
    expect(baselineShiftDots("subscript", undefined, 40, 8)).toBe(-8);
    expect(baselineShiftDots("normal", 2, 40, 8)).toBeCloseTo(2 * 8 * 25.4 / 72);
  });

  it("quotes multiword family names for canvas font declarations", () => {
    expect(cssFontFamily("Arial")).toBe("Arial");
    expect(cssFontFamily("Times New Roman")).toBe('"Times New Roman"');
  });
});
