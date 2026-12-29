import { builtinFontFamily, resolveDeviceFontId, resolvePreviewFontName } from "../customFonts";
import { applyDeviceFontCase, deviceFontInkWidthDots, deviceFontMetrics } from "./deviceFonts";
import { getFontFamily } from "../fontCache";
import type { LabelObject } from "../../types/Group";
import type { LabelConfig } from "../../types/LabelConfig";
import { measureInkWidthPx } from "./measureTextDots";
import { ZPL_FONT_HEIGHT_TO_CSS_RATIO } from "./textPositionTransforms";
import {
  baselineSizeScale,
  cssFontFamily,
  pointSpacingToDots,
  resolveTextStyle,
  resolveTextWeight,
  transformText,
} from "../textTypography";
import type { BaselinePosition, TextFontStyle, TextFontWeight, TextTransform } from "../textTypography";

/** Shared by renderer, resize commit, emit, parser; inkWidth drift would
 *  desync FO/I and FO/B rotations on round-trip. */
export interface TextRenderMetrics {
  content: string;
  fontFamily: string;
  fontScaleX: number;
  inkWidthDots: number;
  /** Canvas-only: explicit CSS size in dots for bitmap device fonts (A-H),
   *  which snap to discrete magnifications. Undefined for the scalable path. */
  fontSizeDots?: number;
  /** Canvas-only device-font position nudge in dots (down+, right+). */
  yOffsetDots?: number;
  xOffsetDots?: number;
  /** Canvas-only device-font inter-char spacing in dots (positive loosens). */
  letterSpacingDots?: number;
  /** Canvas-only resolved bitmap device font (A-H); single source for
   *  consumers that need the id beside the metrics (line pitch, bounds). */
  deviceFontId?: string;
  /** Style string shared by the canvas render and width measurement. */
  fontStyle: string;
  fontSizeScale: number;
  styleLetterSpacingDots: number;
}

/** Parser feeds these (no obj at parse time). */
export interface TextMetricsInput {
  content: string;
  fontHeight: number;
  fontWidth: number;
  printerFontName?: string;
  /** Canvas-only ^CW/^CF fallback; not passed by emit/parser. */
  defaultPrinterFontName?: string;
  /** Canvas-only built-in device-font face (A-H); custom uploads win over it.
   *  Omitted by emit/parser so the round-trip stays PrintLab-based. */
  fontFamilyOverride?: string;
  /** Canvas-only bitmap device-font size/scale (A-H snap to magnifications). */
  fontSizeDots?: number;
  scaleXOverride?: number;
  bold?: boolean;
  italic?: boolean;
  fontWeight?: TextFontWeight;
  fontStyle?: TextFontStyle;
  textTransform?: TextTransform;
  baselinePosition?: BaselinePosition;
  letterSpacingPt?: number;
  dpmm?: number;
  canvasFontFamily?: string;
  /** Canvas-only device-font inter-char spacing folded into inkWidth so the
   *  reverse-box / ^FPR width matches the letter-spaced render. */
  letterSpacingDots?: number;
}

const DEFAULT_FONT_FAMILY = "'PrintLab ZPL', sans-serif";
const DEFAULT_REGULAR_FONT_FAMILY = "'IBM Plex Sans', sans-serif";

export function computeTextRenderMetrics(input: TextMetricsInput): TextRenderMetrics {
  const { content, fontHeight, fontWidth, printerFontName, defaultPrinterFontName } = input;
  const effectiveFontName = printerFontName || defaultPrinterFontName;
  const cachedFamily = effectiveFontName ? getFontFamily(effectiveFontName) : undefined;
  // Keep the existing substitute weight when no face resolves; explicit
  // style values override that baseline and are rendered locally.
  const defaultBold =
    !input.fontFamilyOverride && !input.canvasFontFamily && !cachedFamily;
  const weight = resolveTextWeight(input.fontWeight, input.bold, defaultBold);
  const style = resolveTextStyle(input.fontStyle, input.italic);
  const wantsNonBoldDefault = (input.fontWeight !== undefined || input.bold !== undefined) && weight < 700;
  const fontFamily = cssFontFamily(
    input.canvasFontFamily?.trim() ||
      input.fontFamilyOverride ||
      cachedFamily ||
      (wantsNonBoldDefault ? DEFAULT_REGULAR_FONT_FAMILY : DEFAULT_FONT_FAMILY),
  );
  const fontScaleX =
    input.scaleXOverride ?? (fontWidth > 0 ? fontWidth / fontHeight : 1);
  const fontSizeScale = baselineSizeScale(input.baselinePosition);
  const measureSizeDots =
    (input.fontSizeDots ?? fontHeight / ZPL_FONT_HEIGHT_TO_CSS_RATIO) * fontSizeScale;
  const fontStyle = [
    weight === 700 ? "bold" : weight === 400 ? "" : String(weight),
    style === "normal" ? "" : style,
  ]
    .filter(Boolean)
    .join(" ") || "normal";
  const transformedContent = transformText(content, input.textTransform);
  const glyphWidthDots = measureInkWidthPx(
    transformedContent,
    measureSizeDots,
    fontFamily,
    fontStyle,
  );
  const styleLetterSpacingDots = pointSpacingToDots(input.letterSpacingPt, input.dpmm ?? 8);
  const spacingDots =
    ((input.letterSpacingDots ?? 0) + styleLetterSpacingDots) *
    Math.max(0, [...transformedContent].length - 1);
  const inkWidthDots = Math.max(0, (glyphWidthDots + spacingDots) * fontScaleX);
  return {
    content: transformedContent,
    fontFamily,
    fontScaleX,
    inkWidthDots,
    fontSizeDots: input.fontSizeDots,
    fontStyle,
    fontSizeScale,
    styleLetterSpacingDots,
  };
}

/** Ink extent feeding the FO/I and FO/B anchor shift: cell grid for bitmap
 *  device fonts, measured PrintLab width otherwise. The single derivation
 *  shared by emit and parse; one-sided drift breaks byte-exact round-trips
 *  for rotated fields. Depends on live font-cache state, which is safe:
 *  untouched imports replay verbatim from the overlay, and dirty fields
 *  regenerate with parse and emit reading the same cache. */
export function anchorInkWidthDots(input: {
  fontId: string | undefined;
  content: string;
  fontHeight: number;
  fontWidth: number;
  printerFontName?: string;
}): number {
  const cellGrid = deviceFontInkWidthDots(
    input.fontId,
    input.fontHeight,
    input.fontWidth,
    input.content,
  );
  if (cellGrid !== null) return cellGrid;
  return computeTextRenderMetrics({
    content: input.content,
    fontHeight: input.fontHeight,
    fontWidth: input.fontWidth,
    printerFontName: input.printerFontName,
  }).inkWidthDots;
}

/** Canvas-only preview font priority: fontId -> printerFontName -> defaultFontId.
 *  Emit/parse omit `label` so round-trip stays PrintLab-based. */
export function getTextRenderMetrics(
  obj: LabelObject,
  fontHeightOverride?: number,
  label?: Pick<LabelConfig, "customFonts" | "defaultFontId"> &
    Partial<Pick<LabelConfig, "dpmm" | "jmDensity">>,
  dpmmOverride?: number,
): TextRenderMetrics | null {
  if (obj.type !== "text") return null;
  const p = obj.props;
  const fieldFontId = obj.props.fontId;
  const fieldPrinterFontName = obj.props.printerFontName;
  const customName = label
    ? resolvePreviewFontName(label, fieldFontId)
    : undefined;
  const printerFontName = customName ?? fieldPrinterFontName;
  const defaultPrinterFontName = label
    ? resolvePreviewFontName(label, label.defaultFontId)
    : undefined;
  // Canvas-only: gated on `label` so the emit/parse path keeps PrintLab
  // metrics and the round-trip inkWidth matches.
  const deviceId = label && !p.canvasFontFamily
    ? resolveDeviceFontId(fieldFontId, fieldPrinterFontName, label)
    : undefined;
  const fontFamilyOverride = deviceId ? builtinFontFamily(deviceId) : undefined;
  const fontHeight = fontHeightOverride ?? p.fontHeight;
  const device = deviceFontMetrics(deviceId, fontHeight, p.fontWidth);
  const dpmm = dpmmOverride && dpmmOverride > 0
    ? dpmmOverride
    : label?.dpmm && label.dpmm > 0
      ? label.jmDensity === "B" ? label.dpmm / 2 : label.dpmm
      : 8;
  return {
    ...computeTextRenderMetrics({
      content: applyDeviceFontCase(deviceId, p.content),
      fontHeight,
      fontWidth: p.fontWidth,
      printerFontName,
      defaultPrinterFontName,
      fontFamilyOverride,
      fontSizeDots: device?.fontSizeDots,
      scaleXOverride: device?.scaleX,
      letterSpacingDots: device?.letterSpacingDots,
      canvasFontFamily: p.canvasFontFamily,
      fontWeight: p.fontWeight,
      fontStyle: p.fontStyle,
      textTransform: p.textTransform,
      baselinePosition: p.baselinePosition,
      letterSpacingPt: p.letterSpacingPt,
      dpmm,
      bold: p.bold,
      italic: p.italic,
    }),
    yOffsetDots: device?.yOffsetDots,
    xOffsetDots: device?.xOffsetDots,
    letterSpacingDots: device?.letterSpacingDots,
    styleLetterSpacingDots: pointSpacingToDots(
      p.letterSpacingPt,
      dpmm,
    ),
    deviceFontId: deviceId,
  };
}
