import type { LeafObject } from "@zplab/core/types/Group";
import type { TextProps } from "@zplab/core/registry/text";
import { pointsToDots } from "@zplab/core/lib/units";
import { useT } from "../../hooks/useT";
import { currentPageLabel, useLabelStore } from "../../store/labelStore";
import { inputCls, labelCls } from "./styles";
import { SectionCard } from "./SectionCard";
import { getTextRenderMetrics } from "@zplab/core/lib/labelGeometry/textRenderMetrics";

interface Props {
  objects: readonly Extract<LeafObject, { type: "text" }>[];
  dpmm: number;
  onApply: (patch: Partial<TextProps>) => void;
}

function commonValue<K extends keyof TextProps>(
  objects: Props["objects"],
  key: K,
): { mixed: boolean; value: TextProps[K] | undefined } {
  const first = objects[0]?.props[key];
  return {
    mixed: objects.some((object) => !Object.is(object.props[key], first)),
    value: first,
  };
}

export function MultiTextTypography({ objects, dpmm, onApply }: Props) {
  const textLabels = useT().registry.text;
  const t = textLabels.canvasTextFormatting;
  const label = useLabelStore(currentPageLabel);
  const size = commonValue(objects, "fontHeight");
  const weight = commonValue(objects, "fontWeight");
  const style = commonValue(objects, "fontStyle");
  const family = commonValue(objects, "canvasFontFamily");
  const color = commonValue(objects, "textColor");
  const transform = commonValue(objects, "textTransform");
  const verticalAlign = commonValue(objects, "verticalAlign");
  const blockJustify = commonValue(objects, "blockJustify");
  const textResizeMode = commonValue(objects, "textResizeMode");
  const pointSize =
    typeof size.value === "number" ? Math.round((size.value * 72 * 10) / (dpmm * 25.4)) / 10 : undefined;
  const boldActive = objects.every((object) =>
    getTextRenderMetrics(object, undefined, label, dpmm)?.fontStyle.split(" ").includes("bold") ?? false,
  );
  const italicActive = objects.every((object) =>
    getTextRenderMetrics(object, undefined, label, dpmm)?.fontStyle
      .split(" ")
      .some((style) => style === "italic" || style === "oblique") ?? false,
  );

  return (
    <SectionCard id="multi-text-typography" title={t.stylesLabel}>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.pointSize}</span>
          <input
            type="number"
            className={inputCls}
            aria-label={t.pointSize}
            min={4}
            max={120}
            step={0.5}
            placeholder={size.mixed ? "Mixed" : undefined}
            value={size.mixed ? "" : pointSize ?? ""}
            onChange={(event) => {
              const points = Number(event.target.value);
              if (event.target.value !== "" && Number.isFinite(points) && points >= 4 && points <= 120) {
                onApply({ fontHeight: Math.max(1, pointsToDots(points, dpmm)) });
              }
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.fontWeight}</span>
          <select
            className={inputCls}
            aria-label={t.fontWeight}
            value={weight.mixed ? "mixed" : weight.value ?? ""}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (next === 400 || next === 500 || next === 600 || next === 700 || next === 800) {
                onApply({ fontWeight: next, bold: undefined });
              }
            }}
          >
            <option value="mixed" disabled>{t.mixedValue}</option>
            <option value="">{t.inheritValue}</option>
            <option value={400}>{t.weightNormal}</option>
            <option value={500}>{t.weightMedium}</option>
            <option value={600}>{t.weightSemibold}</option>
            <option value={700}>{t.weightBold}</option>
            <option value={800}>{t.weightExtrabold}</option>
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelCls}>{t.fontFamily}</span>
        <input
          type="text"
          className={inputCls}
          aria-label={t.fontFamily}
          placeholder={family.mixed ? t.mixedValue : t.fontFamilyPlaceholder}
          value={family.mixed ? "" : family.value ?? ""}
          onChange={(event) => onApply({ canvasFontFamily: event.target.value || undefined })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.fontStyle}</span>
          <select
            className={inputCls}
            aria-label={t.fontStyle}
            value={style.mixed ? "mixed" : style.value ?? ""}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "" || next === "normal" || next === "italic" || next === "oblique") {
                onApply({ fontStyle: next === "" ? undefined : next, italic: undefined });
              }
            }}
          >
            <option value="mixed" disabled>{t.mixedValue}</option>
            <option value="">{t.inheritValue}</option>
            <option value="normal">{t.styleNormal}</option>
            <option value="italic">{t.styleItalic}</option>
            <option value="oblique">{t.styleOblique}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.textColor}</span>
          <input
            type="color"
            className={`${inputCls} h-7 p-0.5`}
            aria-label={t.textColor}
            title={color.mixed ? t.mixedValue : undefined}
            value={color.value ?? "#000000"}
            onChange={(event) => onApply({ textColor: event.target.value === "#000000" ? undefined : event.target.value })}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.textTransform}</span>
          <select
            className={inputCls}
            aria-label={t.textTransform}
            value={transform.mixed ? "mixed" : transform.value ?? "none"}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "none" || next === "uppercase" || next === "lowercase" || next === "capitalize") {
                onApply({ textTransform: next === "none" ? undefined : next });
              }
            }}
          >
            <option value="mixed" disabled>{t.mixedValue}</option>
            <option value="none">{t.transformNone}</option>
            <option value="uppercase">{t.transformUppercase}</option>
            <option value="lowercase">{t.transformLowercase}</option>
            <option value="capitalize">{t.transformCapitalize}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>{t.verticalAlign}</span>
          <select
            className={inputCls}
            aria-label={t.verticalAlign}
            value={verticalAlign.mixed ? "mixed" : verticalAlign.value ?? "top"}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "top" || next === "middle" || next === "bottom") {
                onApply({ verticalAlign: next === "top" ? undefined : next });
              }
            }}
          >
            <option value="mixed" disabled>{t.mixedValue}</option>
            <option value="top">{t.alignTop}</option>
            <option value="middle">{t.alignMiddle}</option>
            <option value="bottom">{t.alignBottom}</option>
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelCls}>{textLabels.blockJustify}</span>
        <select
          className={inputCls}
          aria-label={textLabels.blockJustify}
          value={blockJustify.mixed ? "mixed" : blockJustify.value ?? "L"}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "L" || next === "C" || next === "R" || next === "J") {
              onApply({ blockJustify: next });
            }
          }}
        >
          <option value="mixed" disabled>{t.mixedValue}</option>
          <option value="L">{textLabels.justifyL}</option>
          <option value="C">{textLabels.justifyC}</option>
          <option value="R">{textLabels.justifyR}</option>
          <option value="J">{textLabels.justifyJ}</option>
        </select>
      </label>
      <div className="flex items-center justify-between gap-2">
        <span className={labelCls}>{textLabels.dragMode}</span>
        <select
          className={inputCls}
          aria-label={textLabels.dragMode}
          value={textResizeMode.mixed ? "mixed" : textResizeMode.value ?? "frame"}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "frame" || next === "glyph" || next === "both") {
              onApply({ textResizeMode: next });
            }
          }}
        >
          <option value="mixed" disabled>{t.mixedValue}</option>
          <option value="frame">{textLabels.dragModeFrame}</option>
          <option value="glyph">{textLabels.dragModeGlyph}</option>
          <option value="both">{textLabels.dragModeFrame} + {textLabels.dragModeGlyph}</option>
        </select>
      </div>
      <div className="flex gap-1" role="group" aria-label={t.stylesLabel}>
        <button
          type="button"
          aria-label={t.bold}
          aria-pressed={boldActive}
          className={`${inputCls} w-8 font-bold`}
          onClick={() => onApply({ fontWeight: boldActive ? 400 : 700, bold: undefined })}
        >
          B
        </button>
        <button
          type="button"
          aria-label={t.italic}
          aria-pressed={italicActive}
          className={`${inputCls} w-8 italic`}
          onClick={() => onApply({ fontStyle: italicActive ? "normal" : "italic", italic: undefined })}
        >
          I
        </button>
        {(["underline", "strikethrough", "overline"] as const).map((property) => {
          const allActive = objects.every((object) => object.props[property] === true);
          const label = t[property];
          return (
            <button
              key={property}
              type="button"
              aria-label={label}
              aria-pressed={allActive}
              className={`${inputCls} w-8 ${property === "strikethrough" ? "line-through" : property === "overline" ? "overline" : "underline"}`}
              onClick={() => onApply({ [property]: !allActive })}
            >
              {property === "underline" ? "U" : property === "strikethrough" ? "S" : "O"}
            </button>
          );
        })}
      </div>
    </SectionCard>
  );
}
