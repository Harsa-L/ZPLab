import type { TextProps } from "../registry/text";

export type TextFontWeight = NonNullable<TextProps["fontWeight"]>;
export type TextFontStyle = NonNullable<TextProps["fontStyle"]>;
export type TextTransform = NonNullable<TextProps["textTransform"]>;
export type BaselinePosition = NonNullable<TextProps["baselinePosition"]>;

export function transformText(content: string, transform: TextTransform | undefined): string {
  switch (transform) {
    case "uppercase":
      return content.toLocaleUpperCase();
    case "lowercase":
      return content.toLocaleLowerCase();
    case "capitalize":
      return content.replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (_match, prefix: string, letter: string) =>
        prefix + letter.toLocaleUpperCase(),
      );
    default:
      return content;
  }
}

export function resolveTextWeight(
  fontWeight: TextFontWeight | undefined,
  legacyBold: boolean | undefined,
  defaultBold: boolean,
): TextFontWeight {
  if (fontWeight !== undefined) return fontWeight;
  return legacyBold ?? defaultBold ? 700 : 400;
}

export function resolveTextStyle(
  fontStyle: TextFontStyle | undefined,
  legacyItalic: boolean | undefined,
): TextFontStyle {
  return fontStyle ?? (legacyItalic ? "italic" : "normal");
}

export function baselineSizeScale(position: BaselinePosition | undefined): number {
  return position === "normal" || position === undefined ? 1 : 0.65;
}

export function baselineShiftDots(
  position: BaselinePosition | undefined,
  explicitShiftPt: number | undefined,
  fontHeightDots: number,
  dpmm: number,
): number {
  const positionalShift =
    position === "superscript"
      ? fontHeightDots * 0.35
      : position === "subscript"
        ? -fontHeightDots * 0.2
        : 0;
  const pointShift = explicitShiftPt === undefined ? 0 : (explicitShiftPt * dpmm * 25.4) / 72;
  return positionalShift + pointShift;
}

export function pointSpacingToDots(spacingPt: number | undefined, dpmm: number): number {
  return spacingPt === undefined ? 0 : (spacingPt * dpmm * 25.4) / 72;
}

export function cssFontFamily(family: string): string {
  const trimmed = family.trim();
  if (!trimmed || trimmed.startsWith('"') || trimmed.startsWith("'")) return trimmed;
  return /[\s,]/.test(trimmed) ? `"${trimmed.replaceAll('"', '\\"')}"` : trimmed;
}
