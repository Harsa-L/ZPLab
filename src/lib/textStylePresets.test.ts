import { beforeEach, describe, expect, it } from "vitest";
import {
  applyTextStylePreset,
  deleteTextStylePreset,
  listTextStylePresets,
  saveTextStylePreset,
  TextStylePresetError,
} from "./textStylePresets";
import type { TextProps } from "@zplab/core/registry/text";

const props: TextProps = {
  content: "Lot 123",
  fontHeight: 36,
  fontWidth: 54,
  rotation: "N",
  fontId: "A",
  canvasFontFamily: "Arial",
  fontWeight: 600,
  fontStyle: "oblique",
  textTransform: "uppercase",
  verticalAlign: "middle",
  baselinePosition: "superscript",
  baselineShiftPt: 1.5,
  letterSpacingPt: 0.6,
  lineHeightMultiplier: 1.4,
  textColor: "#304050",
  highlightColor: "#fff2a8",
  shadowColor: "#000000",
  shadowOffsetXPt: 1,
  shadowOffsetYPt: 2,
  shadowBlurPt: 3,
  bold: true,
  italic: true,
  underline: false,
  strikethrough: true,
  fpCharGap: 3,
  blockLineSpacing: -2,
  blockJustify: "C",
  blockHangingIndent: 5,
};

describe("text style presets", () => {
  beforeEach(() => localStorage.removeItem("zplab-text-style-presets"));

  it("reuses physical point sizes, width ratio, emphasis and paragraph settings at another density", () => {
    const { preset } = saveTextStylePreset("Shelf header", props, 8);
    const applied = applyTextStylePreset(preset, 12);
    expect(applied).toMatchObject({
      fontId: "A",
      canvasFontFamily: "Arial",
      fontWeight: 600,
      fontStyle: "oblique",
      textTransform: "uppercase",
      verticalAlign: "middle",
      baselinePosition: "superscript",
      baselineShiftPt: 1.5,
      letterSpacingPt: 0.6,
      lineHeightMultiplier: 1.4,
      textColor: "#304050",
      highlightColor: "#fff2a8",
      shadowColor: "#000000",
      shadowOffsetXPt: 1,
      shadowOffsetYPt: 2,
      shadowBlurPt: 3,
      fontHeight: 54,
      fontWidth: 81,
      bold: true,
      italic: true,
      underline: false,
      strikethrough: true,
      fpCharGap: 5,
      blockLineSpacing: -3,
      blockJustify: "C",
      blockHangingIndent: 8,
    });
    expect(applied.content).toBeUndefined();
    expect(listTextStylePresets()).toEqual([preset]);
  });

  it("rejects empty and case-insensitive duplicate names", () => {
    expect(() => saveTextStylePreset("  ", props, 8)).toThrowError(TextStylePresetError);
    saveTextStylePreset("Shelf header", props, 8);
    expect(() => saveTextStylePreset("shelf HEADER", props, 8)).toThrowError(
      expect.objectContaining({ code: "duplicate_name" }),
    );
  });

  it("deletes a selected preset and treats an unknown id as a no-op", () => {
    const { preset } = saveTextStylePreset("Caption", props, 8);
    expect(deleteTextStylePreset("missing")).toHaveLength(1);
    expect(deleteTextStylePreset(preset.id)).toEqual([]);
    expect(listTextStylePresets()).toEqual([]);
  });

  it("surfaces corrupt persisted data instead of silently presenting an empty list", () => {
    localStorage.setItem("zplab-text-style-presets", "{");
    expect(() => listTextStylePresets()).toThrowError(
      expect.objectContaining({ code: "corrupt_storage" }),
    );
  });
});
