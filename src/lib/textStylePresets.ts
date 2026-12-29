import { newId } from "@zplab/core/lib/ids";
import { dotsToPoints, pointsToDots } from "@zplab/core/lib/units";
import type { TextProps } from "@zplab/core/registry/text";

const STORAGE_KEY = "zplab-text-style-presets";
const PRESET_LIMIT = 50;

export interface TextStylePreset {
  id: string;
  name: string;
  fontId?: string;
  printerFontName?: string;
  canvasFontFamily?: string;
  fontWeight?: NonNullable<TextProps["fontWeight"]>;
  fontStyle?: NonNullable<TextProps["fontStyle"]>;
  textTransform?: NonNullable<TextProps["textTransform"]>;
  verticalAlign?: NonNullable<TextProps["verticalAlign"]>;
  baselinePosition?: NonNullable<TextProps["baselinePosition"]>;
  baselineShiftPt?: number;
  letterSpacingPt?: number;
  lineHeightMultiplier?: number;
  textColor?: string;
  highlightColor?: string;
  shadowColor?: string;
  shadowOffsetXPt?: number;
  shadowOffsetYPt?: number;
  shadowBlurPt?: number;
  fontSizePt: number;
  fontWidthRatio?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  overline?: boolean;
  charSpacingPt: number;
  blockLineSpacingPt?: number;
  blockJustify?: "L" | "C" | "R" | "J";
  blockHangingIndentPt?: number;
}
export type TextStylePresetErrorCode =
  | "empty_name"
  | "duplicate_name"
  | "preset_limit"
  | "invalid_data"
  | "storage_unavailable"
  | "corrupt_storage";

export class TextStylePresetError extends Error {
  readonly code: TextStylePresetErrorCode;

  constructor(code: TextStylePresetErrorCode) {
    super(code);
    this.name = "TextStylePresetError";
    this.code = code;
  }
}

function storage(): Storage {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    throw new TextStylePresetError("storage_unavailable");
  }
  throw new TextStylePresetError("storage_unavailable");
}

export function listTextStylePresets(): TextStylePreset[] {
  let raw: string | null;
  try {
    raw = storage().getItem(STORAGE_KEY);
  } catch (error) {
    if (error instanceof TextStylePresetError) throw error;
    throw new TextStylePresetError("storage_unavailable");
  }
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new TextStylePresetError("corrupt_storage");
  }
  const presets = parseStoredPresets(parsed);
  if (!presets) throw new TextStylePresetError("corrupt_storage");
  return presets;
}

export function saveTextStylePreset(
  name: string,
  props: TextProps,
  dpmm: number,
): { presets: TextStylePreset[]; preset: TextStylePreset } {
  const trimmed = name.trim();
  if (!trimmed) throw new TextStylePresetError("empty_name");
  if (trimmed.length > 48 || !Number.isFinite(dpmm) || dpmm <= 0) {
    throw new TextStylePresetError("invalid_data");
  }
  const presets = listTextStylePresets();
  if (presets.some((preset) => preset.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase())) {
    throw new TextStylePresetError("duplicate_name");
  }
  if (presets.length >= PRESET_LIMIT) throw new TextStylePresetError("preset_limit");

  const candidate = {
    id: newId(),
    name: trimmed,
    ...(props.fontId ? { fontId: props.fontId } : {}),
    ...(props.printerFontName ? { printerFontName: props.printerFontName } : {}),
    ...(props.canvasFontFamily ? { canvasFontFamily: props.canvasFontFamily } : {}),
    ...(props.fontWeight === undefined ? {} : { fontWeight: props.fontWeight }),
    ...(props.fontStyle === undefined ? {} : { fontStyle: props.fontStyle }),
    ...(props.textTransform === undefined ? {} : { textTransform: props.textTransform }),
    ...(props.verticalAlign === undefined ? {} : { verticalAlign: props.verticalAlign }),
    ...(props.baselinePosition === undefined ? {} : { baselinePosition: props.baselinePosition }),
    ...(props.baselineShiftPt === undefined ? {} : { baselineShiftPt: props.baselineShiftPt }),
    ...(props.letterSpacingPt === undefined ? {} : { letterSpacingPt: props.letterSpacingPt }),
    ...(props.lineHeightMultiplier === undefined ? {} : { lineHeightMultiplier: props.lineHeightMultiplier }),
    ...(props.textColor === undefined ? {} : { textColor: props.textColor }),
    ...(props.highlightColor === undefined ? {} : { highlightColor: props.highlightColor }),
    ...(props.shadowColor === undefined ? {} : { shadowColor: props.shadowColor }),
    ...(props.shadowOffsetXPt === undefined ? {} : { shadowOffsetXPt: props.shadowOffsetXPt }),
    ...(props.shadowOffsetYPt === undefined ? {} : { shadowOffsetYPt: props.shadowOffsetYPt }),
    ...(props.shadowBlurPt === undefined ? {} : { shadowBlurPt: props.shadowBlurPt }),
    fontSizePt: Math.min(120, Math.max(4, dotsToPoints(props.fontHeight, dpmm))),
    ...(props.fontWidth > 0 ? { fontWidthRatio: props.fontWidth / props.fontHeight } : {}),
    ...(props.bold === undefined ? {} : { bold: props.bold }),
    ...(props.italic === undefined ? {} : { italic: props.italic }),
    ...(props.underline === undefined ? {} : { underline: props.underline }),
    ...(props.strikethrough === undefined ? {} : { strikethrough: props.strikethrough }),
    ...(props.overline === undefined ? {} : { overline: props.overline }),
    charSpacingPt: dotsToPoints(props.fpCharGap ?? 0, dpmm),
    ...(props.blockLineSpacing === undefined
      ? {}
      : { blockLineSpacingPt: dotsToPoints(props.blockLineSpacing, dpmm) }),
    ...(props.blockJustify === undefined ? {} : { blockJustify: props.blockJustify }),
    ...(props.blockHangingIndent === undefined
      ? {}
      : { blockHangingIndentPt: dotsToPoints(props.blockHangingIndent, dpmm) }),
  };
  const preset = parsePreset(candidate);
  if (!preset) throw new TextStylePresetError("invalid_data");
  const next = [...presets, preset];
  write(next);
  return { presets: next, preset };
}

export function deleteTextStylePreset(id: string): TextStylePreset[] {
  const current = listTextStylePresets();
  const next = current.filter((preset) => preset.id !== id);
  if (next.length === current.length) return current;
  write(next);
  return next;
}

export function applyTextStylePreset(
  preset: TextStylePreset,
  dpmm: number,
): Partial<TextProps> {
  if (!Number.isFinite(dpmm) || dpmm <= 0) {
    throw new TextStylePresetError("invalid_data");
  }
  const fontHeight = Math.max(1, pointsToDots(preset.fontSizePt, dpmm));
  return {
    fontId: preset.fontId,
    printerFontName: preset.printerFontName,
    canvasFontFamily: preset.canvasFontFamily,
    fontWeight: preset.fontWeight,
    fontStyle: preset.fontStyle,
    textTransform: preset.textTransform,
    verticalAlign: preset.verticalAlign,
    baselinePosition: preset.baselinePosition,
    baselineShiftPt: preset.baselineShiftPt,
    letterSpacingPt: preset.letterSpacingPt,
    lineHeightMultiplier: preset.lineHeightMultiplier,
    textColor: preset.textColor,
    highlightColor: preset.highlightColor,
    shadowColor: preset.shadowColor,
    shadowOffsetXPt: preset.shadowOffsetXPt,
    shadowOffsetYPt: preset.shadowOffsetYPt,
    shadowBlurPt: preset.shadowBlurPt,
    fontHeight,
    fontWidth: preset.fontWidthRatio === undefined
      ? 0
      : Math.max(1, Math.round(fontHeight * preset.fontWidthRatio)),
    bold: preset.bold,
    italic: preset.italic,
    underline: preset.underline,
    strikethrough: preset.strikethrough,
    overline: preset.overline,
    fpCharGap: preset.charSpacingPt > 0 ? pointsToDots(preset.charSpacingPt, dpmm) : undefined,
    blockLineSpacing: preset.blockLineSpacingPt === undefined
      ? undefined
      : pointsToDots(preset.blockLineSpacingPt, dpmm),
    blockJustify: preset.blockJustify,
    blockHangingIndent: preset.blockHangingIndentPt === undefined
      ? undefined
      : Math.max(0, pointsToDots(preset.blockHangingIndentPt, dpmm)),
  };
}

function write(presets: TextStylePreset[]): void {
  try {
    storage().setItem(STORAGE_KEY, JSON.stringify({ version: 2, presets }));
  } catch (error) {
    if (error instanceof TextStylePresetError) throw error;
    throw new TextStylePresetError("storage_unavailable");
  }
}

function parseStoredPresets(value: unknown): TextStylePreset[] | undefined {
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2) || !Array.isArray(value.presets)) return undefined;
  if (value.presets.length > PRESET_LIMIT) return undefined;
  const presets: TextStylePreset[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const candidate of value.presets) {
    const preset = parsePreset(candidate);
    if (!preset) return undefined;
    const normalizedName = preset.name.toLocaleLowerCase();
    if (ids.has(preset.id) || names.has(normalizedName)) return undefined;
    ids.add(preset.id);
    names.add(normalizedName);
    presets.push(preset);
  }
  return presets;
}

function parsePreset(value: unknown): TextStylePreset | undefined {
  if (!isRecord(value)) return undefined;
  const {
    id, name, fontId, printerFontName, canvasFontFamily, fontWeight, fontStyle,
    textTransform, verticalAlign, baselinePosition, baselineShiftPt, letterSpacingPt,
    lineHeightMultiplier, textColor, highlightColor, shadowColor, shadowOffsetXPt,
    shadowOffsetYPt, shadowBlurPt, fontSizePt, fontWidthRatio, bold, italic,
    underline, strikethrough, overline, charSpacingPt, blockLineSpacingPt, blockJustify,
    blockHangingIndentPt,
  } = value;
  if (
    typeof id !== "string" || id.length < 1 || id.length > 80 ||
    typeof name !== "string" || name.trim().length < 1 || name.trim().length > 48 ||
    (fontId !== undefined && (typeof fontId !== "string" || !/^[0-9A-Z]$/.test(fontId))) ||
    (printerFontName !== undefined && (typeof printerFontName !== "string" || !printerFontName || printerFontName.length > 256)) ||
    (fontId !== undefined && printerFontName !== undefined) ||
    (canvasFontFamily !== undefined && (typeof canvasFontFamily !== "string" || canvasFontFamily.trim().length > 128)) ||
    (fontWeight !== undefined && fontWeight !== 400 && fontWeight !== 500 && fontWeight !== 600 && fontWeight !== 700 && fontWeight !== 800) ||
    (fontStyle !== undefined && fontStyle !== "normal" && fontStyle !== "italic" && fontStyle !== "oblique") ||
    (textTransform !== undefined && textTransform !== "none" && textTransform !== "uppercase" && textTransform !== "lowercase" && textTransform !== "capitalize") ||
    (verticalAlign !== undefined && verticalAlign !== "top" && verticalAlign !== "middle" && verticalAlign !== "bottom") ||
    (baselinePosition !== undefined && baselinePosition !== "normal" && baselinePosition !== "superscript" && baselinePosition !== "subscript") ||
    (baselineShiftPt !== undefined && !finiteInRange(baselineShiftPt, -144, 144)) ||
    (letterSpacingPt !== undefined && !finiteInRange(letterSpacingPt, -2, 10)) ||
    (lineHeightMultiplier !== undefined && !finiteInRange(lineHeightMultiplier, 0.8, 3)) ||
    !optionalColor(textColor) ||
    !optionalColor(highlightColor) ||
    !optionalColor(shadowColor) ||
    (shadowOffsetXPt !== undefined && !finiteInRange(shadowOffsetXPt, -144, 144)) ||
    (shadowOffsetYPt !== undefined && !finiteInRange(shadowOffsetYPt, -144, 144)) ||
    (shadowBlurPt !== undefined && !finiteInRange(shadowBlurPt, 0, 144)) ||
    !finiteInRange(fontSizePt, 1, 4096) ||
    (fontWidthRatio !== undefined && !finiteInRange(fontWidthRatio, Number.MIN_VALUE, 1000)) ||
    !optionalBoolean(bold) ||
    !optionalBoolean(italic) ||
    !optionalBoolean(underline) ||
    !optionalBoolean(strikethrough) ||
    !optionalBoolean(overline) ||
    !finiteInRange(charSpacingPt, 0, 4096) ||
    (blockLineSpacingPt !== undefined && !finiteInRange(blockLineSpacingPt, -4096, 4096)) ||
    (blockJustify !== undefined && !isBlockJustify(blockJustify)) ||
    (blockHangingIndentPt !== undefined && !finiteInRange(blockHangingIndentPt, 0, 4096))
  ) {
    return undefined;
  }
  return {
    id,
    name: name.trim(),
    ...(fontId === undefined ? {} : { fontId }),
    ...(printerFontName === undefined ? {} : { printerFontName }),
    ...(canvasFontFamily === undefined ? {} : { canvasFontFamily: canvasFontFamily.trim() }),
    ...(fontWeight === undefined ? {} : { fontWeight }),
    ...(fontStyle === undefined ? {} : { fontStyle }),
    ...(textTransform === undefined ? {} : { textTransform }),
    ...(verticalAlign === undefined ? {} : { verticalAlign }),
    ...(baselinePosition === undefined ? {} : { baselinePosition }),
    ...(baselineShiftPt === undefined ? {} : { baselineShiftPt }),
    ...(letterSpacingPt === undefined ? {} : { letterSpacingPt }),
    ...(lineHeightMultiplier === undefined ? {} : { lineHeightMultiplier }),
    ...(textColor === undefined ? {} : { textColor }),
    ...(highlightColor === undefined ? {} : { highlightColor }),
    ...(shadowColor === undefined ? {} : { shadowColor }),
    ...(shadowOffsetXPt === undefined ? {} : { shadowOffsetXPt }),
    ...(shadowOffsetYPt === undefined ? {} : { shadowOffsetYPt }),
    ...(shadowBlurPt === undefined ? {} : { shadowBlurPt }),
    fontSizePt,
    ...(fontWidthRatio === undefined ? {} : { fontWidthRatio }),
    ...(bold === undefined ? {} : { bold }),
    ...(italic === undefined ? {} : { italic }),
    ...(underline === undefined ? {} : { underline }),
    ...(strikethrough === undefined ? {} : { strikethrough }),
    ...(overline === undefined ? {} : { overline }),
    charSpacingPt,
    ...(blockLineSpacingPt === undefined ? {} : { blockLineSpacingPt }),
    ...(blockJustify === undefined ? {} : { blockJustify }),
    ...(blockHangingIndentPt === undefined ? {} : { blockHangingIndentPt }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === "boolean";
}

function isBlockJustify(value: unknown): value is NonNullable<TextStylePreset["blockJustify"]> {
  return value === "L" || value === "C" || value === "R" || value === "J";
}

function finiteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function optionalColor(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value));
}
