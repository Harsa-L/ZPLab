import { useEffect, useRef, useState } from "react";
import type { ObjectTypeUi } from "./panelTypes";
import { useT } from "../hooks/useT";
import { buttonCls, inputCls, labelCls } from "../components/Properties/styles";
import { FONT_FILE_ACCEPT, getFontFamily, hasFontBytes, loadFontFile } from "@zplab/core/lib/fontCache";
import { useFontCacheVersion } from "../hooks/useFontCacheVersion";
import { useLabelStore } from "../store/labelStore";
import { currentObjects, currentPageLabel } from "../store/labelStore.selectors";
import { reverseTextHasBacking, reverseTextHasOwnBacking } from "@zplab/core/lib/reverseBacking";
import { RotationSelect } from "../components/Properties/RotationSelect";
import { UnitNumberInput } from "../components/Properties/UnitNumberInput";
import { NumberInput } from "../components/Properties/NumberInput";
import { ContentEditorButton } from "../components/Properties/ContentEditorButton";
import { FpSettings } from "../components/Properties/FpSettings";
import { TextModeSection } from "../components/Properties/TextModeSection";
import { SectionCard, StaticSectionCard } from "../components/Properties/SectionCard";
import { SerialModeCheckbox, SerialParts } from "../components/Properties/SerialModeSection";
import { FieldLabel, ZplCmd } from "../components/Properties/ZplCmd";
import { Select } from "../components/ui/Select";
import { fontSelectGroups } from "../components/Properties/fontSelectGroups";
import { fieldGridCols, fieldGridCell } from "../components/ui/formStyles";
import { hasCanvasOnlyTypography, resolveTextMode, type TextProps } from "@zplab/core/registry/text";
import { dotsToPoints, pointsToDots } from "@zplab/core/lib/units";
import { effectiveDpmm } from "@zplab/core/types/LabelConfig";
import { getTextRenderMetrics } from "@zplab/core/lib/labelGeometry/textRenderMetrics";
import {
  applyTextStylePreset,
  deleteTextStylePreset,
  listTextStylePresets,
  saveTextStylePreset,
  TextStylePresetError,
  type TextStylePreset,
} from "../lib/textStylePresets";

const FONT_SIZE_PRESETS_PT = [
  6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 84, 96,
] as const;
const CANVAS_FONT_FAMILIES = [
  "Arial", "Helvetica", "Inter", "Roboto", "Montserrat", "Poppins", "Oswald", "Anton",
  "Georgia", "Merriweather", "Courier New", "Roboto Mono", "Impact", "IBM Plex Sans",
  "IBM Plex Mono", "system-ui",
] as const;

export const textPanel: ObjectTypeUi<TextProps> = {
  PropertiesPanel: ({ obj, onChange }) => {
    const t = useT();
    const p = obj.props;
    const fileRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [textStylePresets, setTextStylePresets] = useState<TextStylePreset[]>([]);
    const [selectedStylePreset, setSelectedStylePreset] = useState("");
    const [newStylePresetName, setNewStylePresetName] = useState("");
    const [stylePresetError, setStylePresetError] = useState("");
    useFontCacheVersion();
    const label = useLabelStore((s) => s.label);
    const pageDpmm = useLabelStore((s) => effectiveDpmm(currentPageLabel(s)));
    const addReverseBackground = useLabelStore((s) => s.addReverseBackground);
    const removeReverseBackground = useLabelStore((s) => s.removeReverseBackground);
    const hasReverseBacking = useLabelStore((s) =>
      reverseTextHasBacking(currentObjects(s), obj.id, currentPageLabel(s)),
    );
    const hasOwnReverseBacking = useLabelStore((s) =>
      reverseTextHasOwnBacking(currentObjects(s), obj.id, currentPageLabel(s)),
    );

    const fontGroups = fontSelectGroups(label, t, t.registry.text.useLabelDefault);
    const fontHasBytes = !!p.printerFontName && hasFontBytes(p.printerFontName);
    const fontLoaded = fontHasBytes && !!getFontFamily(p.printerFontName as string);
    const fontAssignedButMissing = !!p.printerFontName && !fontHasBytes;
    // The legacy font-filename override is the remaining advanced-only control.
    const [showAdvanced, setShowAdvanced] = useState(!!p.printerFontName);
    // Serial mode is a plain single-line ^A counter: reverse, ^FB/^TB blocks and
    // ^FP direction don't apply, so their controls are hidden. The props lie
    // dormant (suppressed via resolveTextMode, not dropped), so turning serial
    // off restores the formatting.
    const isSerial = !!p.serial;
    const formattingText = t.registry.text.canvasTextFormatting;
    const pointSize = Math.min(120, Math.max(4, Math.round(dotsToPoints(p.fontHeight, pageDpmm) * 10) / 10));
    const renderMetrics = getTextRenderMetrics({ ...obj, type: "text" }, undefined, label, pageDpmm);
    const boldActive = p.fontWeight !== undefined
      ? p.fontWeight >= 700
      : renderMetrics?.fontStyle.split(" ").includes("bold") ?? false;
    const italicActive = p.fontStyle !== undefined
      ? p.fontStyle !== "normal"
      : renderMetrics?.fontStyle.split(" ").some((style) => style === "italic" || style === "oblique") ?? false;
    const selectedWeight = p.fontWeight ?? (boldActive ? 700 : 400);
    const selectedStyle = p.fontStyle ?? (italicActive ? "italic" : "normal");
    const formatButtons = [
      {
        label: t.registry.text.canvasTextFormatting.bold,
        mark: "B",
        active: boldActive,
        className: "font-bold",
        onClick: () => onChange({ fontWeight: boldActive ? 400 : 700, bold: undefined }),
      },
      {
        label: t.registry.text.canvasTextFormatting.italic,
        mark: "I",
        active: italicActive,
        className: "italic",
        onClick: () =>
          onChange({ fontStyle: italicActive ? "normal" : "italic", italic: undefined }),
      },
      {
        label: t.registry.text.canvasTextFormatting.underline,
        mark: "U",
        active: !!p.underline,
        className: "underline",
        onClick: () => onChange({ underline: !p.underline }),
      },
      {
        label: t.registry.text.canvasTextFormatting.strikethrough,
        mark: "S",
        active: !!p.strikethrough,
        className: "line-through",
        onClick: () => onChange({ strikethrough: !p.strikethrough }),
      },
      {
        label: formattingText.overline,
        mark: "O",
        active: !!p.overline,
        className: "overline",
        onClick: () => onChange({ overline: !p.overline }),
      },
    ];
    const hasCanvasStyle = hasCanvasOnlyTypography(p);

    useEffect(() => {
      try {
        setTextStylePresets(listTextStylePresets());
      } catch (error) {
        if (error instanceof TextStylePresetError) {
          setStylePresetError(formattingText.presetStorageError);
        } else {
          throw error;
        }
      }
    }, [formattingText.presetStorageError]);

    const handleStylePresetError = (error: unknown) => {
      if (!(error instanceof TextStylePresetError)) throw error;
      const messages: Record<TextStylePresetError["code"], string> = {
        empty_name: formattingText.presetNameRequired,
        duplicate_name: formattingText.presetNameExists,
        preset_limit: formattingText.presetLimitReached,
        invalid_data: formattingText.presetInvalid,
        storage_unavailable: formattingText.presetStorageError,
        corrupt_storage: formattingText.presetStorageError,
      };
      setStylePresetError(messages[error.code]);
    };

    const handleSaveStylePreset = () => {
      try {
        const result = saveTextStylePreset(newStylePresetName, p, pageDpmm);
        setTextStylePresets(result.presets);
        setSelectedStylePreset(result.preset.id);
        setNewStylePresetName("");
        setStylePresetError("");
      } catch (error) {
        handleStylePresetError(error);
      }
    };

    const handleApplyStylePreset = () => {
      const preset = textStylePresets.find((item) => item.id === selectedStylePreset);
      if (!preset) return;
      onChange(applyTextStylePreset(preset, pageDpmm));
      setStylePresetError("");
    };

    const handleDeleteStylePreset = () => {
      try {
        setTextStylePresets(deleteTextStylePreset(selectedStylePreset));
        setSelectedStylePreset("");
        setStylePresetError("");
      } catch (error) {
        handleStylePresetError(error);
      }
    };

    const handleFontUpload = async (file: File) => {
      if (!p.printerFontName) return;
      setUploading(true);
      try {
        await loadFontFile(file, p.printerFontName);
      } finally {
        setUploading(false);
      }
    };

    return (
      <>
        <StaticSectionCard title={t.registry.text.content} cmd="^FD">
          {isSerial ? <SerialParts obj={obj} onChange={onChange} /> : <ContentEditorButton obj={obj} />}
        </StaticSectionCard>

        <SectionCard id="text-typography" title={t.properties.typographySection}>
          <SerialModeCheckbox obj={obj} onChange={onChange} />
          <div className="flex flex-col gap-1">
            <FieldLabel cmd="^A">{t.registry.text.printerFont}</FieldLabel>
            <Select
              aria-label={t.registry.text.printerFont}
              value={p.fontId ?? ""}
              groups={fontGroups}
              onChange={(v) =>
                onChange({
                  fontId: v || undefined,
                  // Selecting an alias supersedes the legacy filename form.
                  printerFontName: v ? undefined : p.printerFontName,
                })
              }
            />
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel>{formattingText.fontFamily}</FieldLabel>
            <input
              type="text"
              list="zplab-canvas-font-families"
              className={inputCls}
              aria-label={formattingText.fontFamily}
              placeholder={formattingText.fontFamilyPlaceholder}
              value={p.canvasFontFamily ?? ""}
              onChange={(event) => onChange({ canvasFontFamily: event.target.value || undefined })}
            />
            <datalist id="zplab-canvas-font-families">
              {CANVAS_FONT_FAMILIES.map((family) => <option key={family} value={family} />)}
            </datalist>
          </div>

          <div className={`grid grid-cols-2 ${fieldGridCols}`}>
            <UnitNumberInput
              label={t.registry.text.fontHeight}
              scope="page"
              valueDots={p.fontHeight}
              minDots={Math.max(1, pointsToDots(4, pageDpmm))}
              maxDots={pointsToDots(120, pageDpmm)}
              onChangeDots={(fontHeight) => onChange({ fontHeight })}
              zplCmd="^A"
              className={fieldGridCell}
            />
            <UnitNumberInput
              label={t.registry.text.fontWidth}
              scope="page"
              valueDots={p.fontWidth}
              minDots={0}
              onChangeDots={(fontWidth) => onChange({ fontWidth })}
              zplCmd="^A"
              className={fieldGridCell}
            />
          </div>

          <NumberInput
            label={t.registry.text.canvasTextFormatting.pointSize}
            value={pointSize}
            min={4}
            max={120}
            step={0.5}
            onChange={(points) =>
              onChange({ fontHeight: Math.max(1, pointsToDots(Math.min(120, Math.max(4, points)), pageDpmm)) })
            }
            zplCmd="^A"
          />
          <div className="flex flex-col gap-1">
            <span className={labelCls}>{t.registry.text.canvasTextFormatting.sizePresets}</span>
            <div className="grid grid-cols-6 gap-1" role="group" aria-label={t.registry.text.canvasTextFormatting.sizePresets}>
              {FONT_SIZE_PRESETS_PT.map((points) => {
                const active = p.fontHeight === pointsToDots(points, pageDpmm);
                return (
                  <button
                    key={points}
                    type="button"
                    aria-label={`${points} pt`}
                    aria-pressed={active}
                    onClick={() => onChange({ fontHeight: Math.max(1, pointsToDots(points, pageDpmm)) })}
                    className={`rounded border px-1 py-0.5 text-[10px] transition-colors ${
                      active
                        ? "border-accent bg-accent-dim text-accent"
                        : "border-border text-muted hover:text-text hover:bg-surface-2"
                    }`}
                  >
                    {points}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`grid grid-cols-2 ${fieldGridCols}`}>
            <div className={fieldGridCell}>
              <FieldLabel>{formattingText.fontWeight}</FieldLabel>
              <select
                className={inputCls}
                aria-label={formattingText.fontWeight}
                value={selectedWeight}
                onChange={(event) => {
                  const weight = Number(event.target.value);
                  if (weight === 400 || weight === 500 || weight === 600 || weight === 700 || weight === 800) {
                    onChange({ fontWeight: weight, bold: undefined });
                  }
                }}
              >
                <option value={400}>{formattingText.weightNormal}</option>
                <option value={500}>{formattingText.weightMedium}</option>
                <option value={600}>{formattingText.weightSemibold}</option>
                <option value={700}>{formattingText.weightBold}</option>
                <option value={800}>{formattingText.weightExtrabold}</option>
              </select>
            </div>
            <div className={fieldGridCell}>
              <FieldLabel>{formattingText.fontStyle}</FieldLabel>
              <select
                className={inputCls}
                aria-label={formattingText.fontStyle}
                value={selectedStyle}
                onChange={(event) => {
                  const style = event.target.value;
                  if (style === "normal" || style === "italic" || style === "oblique") {
                    onChange({ fontStyle: style, italic: undefined });
                  }
                }}
              >
                <option value="normal">{formattingText.styleNormal}</option>
                <option value="italic">{formattingText.styleItalic}</option>
                <option value="oblique">{formattingText.styleOblique}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className={labelCls}>{t.registry.text.canvasTextFormatting.stylesLabel}</span>
            <div className="flex gap-1" role="group" aria-label={t.registry.text.canvasTextFormatting.stylesLabel}>
              {formatButtons.map((style) => (
                <button
                  key={style.label}
                  type="button"
                  aria-label={style.label}
                  aria-pressed={style.active}
                  onClick={style.onClick}
                  className={`w-8 h-7 rounded border text-xs transition-colors ${
                    style.active
                      ? "border-accent bg-accent-dim text-accent"
                      : "border-border text-muted hover:text-text hover:bg-surface-2"
                  } ${style.className}`}
                >
                  {style.mark}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-border pt-2">
              <div className="flex flex-col gap-1">
                <FieldLabel>{formattingText.textTransform}</FieldLabel>
                <select
                  className={inputCls}
                  aria-label={formattingText.textTransform}
                  value={p.textTransform ?? "none"}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "none" || value === "uppercase" || value === "lowercase" || value === "capitalize") {
                      onChange({ textTransform: value === "none" ? undefined : value });
                    }
                  }}
                >
                  <option value="none">{formattingText.transformNone}</option>
                  <option value="uppercase">{formattingText.transformUppercase}</option>
                  <option value="lowercase">{formattingText.transformLowercase}</option>
                  <option value="capitalize">{formattingText.transformCapitalize}</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <FieldLabel>{formattingText.baseline}</FieldLabel>
                <select
                  className={inputCls}
                  aria-label={formattingText.baseline}
                  value={p.baselinePosition ?? "normal"}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "normal" || value === "superscript" || value === "subscript") {
                      onChange({ baselinePosition: value === "normal" ? undefined : value });
                    }
                  }}
                >
                  <option value="normal">{formattingText.baselineNormal}</option>
                  <option value="superscript">{formattingText.superscript}</option>
                  <option value="subscript">{formattingText.subscript}</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <FieldLabel>{formattingText.verticalAlign}</FieldLabel>
              <select
                className={inputCls}
                aria-label={formattingText.verticalAlign}
                value={p.verticalAlign ?? "top"}
                disabled={isSerial || resolveTextMode(p) === "normal"}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "top" || value === "middle" || value === "bottom") {
                    onChange({ verticalAlign: value === "top" ? undefined : value });
                  }
                }}
              >
                <option value="top">{formattingText.alignTop}</option>
                <option value="middle">{formattingText.alignMiddle}</option>
                <option value="bottom">{formattingText.alignBottom}</option>
              </select>
            </div>

            <div className={`grid grid-cols-2 ${fieldGridCols}`}>
              <div className={fieldGridCell}>
                <label className={labelCls} htmlFor="text-color">{formattingText.textColor}</label>
                <input
                  id="text-color"
                  type="color"
                  className={`${inputCls} h-7 p-0.5`}
                  value={p.textColor ?? "#000000"}
                  onChange={(event) => onChange({ textColor: event.target.value.toLowerCase() === "#000000" ? undefined : event.target.value })}
                />
              </div>
              <div className={fieldGridCell}>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={!!p.highlightColor}
                    onChange={(event) => onChange({ highlightColor: event.target.checked ? "#fff2a8" : undefined })}
                  />
                  <span className={labelCls}>{formattingText.highlightColor}</span>
                </label>
                {p.highlightColor && (
                  <input
                    type="color"
                    className={`${inputCls} h-7 p-0.5`}
                    aria-label={formattingText.highlightColor}
                    value={p.highlightColor}
                    onChange={(event) => onChange({ highlightColor: event.target.value })}
                  />
                )}
              </div>
            </div>

            <div className={`grid grid-cols-2 ${fieldGridCols}`}>
              <NumberInput
                label={formattingText.letterSpacing}
                value={p.letterSpacingPt ?? 0}
                min={-2}
                max={10}
                step={0.2}
                onChange={(letterSpacingPt) => onChange({ letterSpacingPt: letterSpacingPt === 0 ? undefined : letterSpacingPt })}
                className={fieldGridCell}
              />
              <NumberInput
                label={formattingText.baselineShift}
                value={p.baselineShiftPt ?? 0}
                min={-144}
                max={144}
                step={0.5}
                onChange={(baselineShiftPt) => onChange({ baselineShiftPt: baselineShiftPt === 0 ? undefined : baselineShiftPt })}
                className={fieldGridCell}
              />
            </div>

            <div className={`grid grid-cols-2 ${fieldGridCols}`}>
              <NumberInput
                label={formattingText.lineHeight}
                value={p.lineHeightMultiplier ?? 1}
                min={0.8}
                max={3}
                step={0.1}
                disabled={isSerial || resolveTextMode(p) === "normal"}
                onChange={(lineHeightMultiplier) => onChange({ lineHeightMultiplier: lineHeightMultiplier === 1 ? undefined : lineHeightMultiplier })}
                className={fieldGridCell}
              />
              <label className={`flex items-center gap-2 ${fieldGridCell} cursor-pointer`}>
                <input
                  type="checkbox"
                  className="accent-accent"
                  checked={!!p.shadowColor}
                  onChange={(event) => onChange({
                    shadowColor: event.target.checked ? "#000000" : undefined,
                    shadowOffsetXPt: event.target.checked ? 1 : undefined,
                    shadowOffsetYPt: event.target.checked ? 1 : undefined,
                    shadowBlurPt: event.target.checked ? 1.5 : undefined,
                  })}
                />
                <span className={labelCls}>{formattingText.shadow}</span>
              </label>
            </div>
            {p.shadowColor && (
              <>
                <div className="flex flex-col gap-1">
                  <label className={labelCls} htmlFor="text-shadow-color">{formattingText.shadow}</label>
                  <input
                    id="text-shadow-color"
                    type="color"
                    className={`${inputCls} h-7 p-0.5`}
                    value={p.shadowColor}
                    onChange={(event) => onChange({ shadowColor: event.target.value })}
                  />
                </div>
                <div className={`grid grid-cols-2 ${fieldGridCols}`}>
                  <NumberInput label={formattingText.shadowOffsetX} value={p.shadowOffsetXPt ?? 0} min={-144} max={144} step={0.5} onChange={(shadowOffsetXPt) => onChange({ shadowOffsetXPt })} className={fieldGridCell} />
                  <NumberInput label={formattingText.shadowOffsetY} value={p.shadowOffsetYPt ?? 0} min={-144} max={144} step={0.5} onChange={(shadowOffsetYPt) => onChange({ shadowOffsetYPt })} className={fieldGridCell} />
                </div>
                <NumberInput label={formattingText.shadowBlur} value={p.shadowBlurPt ?? 0} min={0} max={144} step={0.5} onChange={(shadowBlurPt) => onChange({ shadowBlurPt })} />
              </>
            )}
          </div>
          {hasCanvasStyle && (
            <p className="text-[10px] text-muted">
              {formattingText.localOnlyHint}
            </p>
          )}
          <div className="flex flex-col gap-1.5 border-t border-border pt-2">
            <span className={labelCls}>{formattingText.presetLabel}</span>
            <select
              aria-label={formattingText.presetLabel}
              className={inputCls}
              value={selectedStylePreset}
              onChange={(event) => {
                setSelectedStylePreset(event.target.value);
                setStylePresetError("");
              }}
            >
              <option value="">{formattingText.presetChoose}</option>
              {textStylePresets.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.name}</option>
              ))}
            </select>
            <div className="flex gap-1">
              <button
                type="button"
                className={`${buttonCls} flex-1`}
                onClick={handleApplyStylePreset}
                disabled={!selectedStylePreset}
              >
                {formattingText.presetApply}
              </button>
              <button
                type="button"
                className={buttonCls}
                onClick={handleDeleteStylePreset}
                disabled={!selectedStylePreset}
              >
                {formattingText.presetDelete}
              </button>
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                className={`${inputCls} min-w-0 flex-1`}
                aria-label={formattingText.presetName}
                value={newStylePresetName}
                maxLength={48}
                onChange={(event) => setNewStylePresetName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleSaveStylePreset();
                }}
              />
              <button
                type="button"
                className={buttonCls}
                onClick={handleSaveStylePreset}
                disabled={!newStylePresetName.trim()}
              >
                {formattingText.presetSave}
              </button>
            </div>
            {stylePresetError && (
              <p role="alert" className="text-[10px] text-warning">
                {stylePresetError}
              </p>
            )}
          </div>

          <RotationSelect
            value={p.rotation}
            onChange={(rotation) => onChange({ rotation })}
            zplCmd="^A"
          />

          {!isSerial && <FpSettings props={p} onChange={onChange} />}

          {!isSerial && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={p.reverse ?? false}
                    onChange={(e) => onChange({ reverse: e.target.checked })}
                  />
                  <span className={labelCls}>{t.registry.text.reverse}</span>
                </label>
                <ZplCmd cmd="^FR" />
              </div>
              {/* ^FR knocks out of whatever is behind it, so white-on-black needs
                  a real black box; one click drops one sized to this text. The box
                  is a separate object, so offer to clear it once reverse is off. */}
              {p.reverse && !hasReverseBacking && (
                <button type="button" className={buttonCls} onClick={() => addReverseBackground(obj.id)}>
                  {t.registry.text.addReverseBg}
                </button>
              )}
              {!p.reverse && hasOwnReverseBacking && (
                <button type="button" className={buttonCls} onClick={() => removeReverseBackground(obj.id)}>
                  {t.registry.text.removeReverseBg}
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <button
              type="button"
              className="text-[10px] text-muted hover:text-text text-left"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
            >
              {showAdvanced
                ? `▾ ${t.registry.text.fontAdvanced}`
                : `▸ ${t.registry.text.fontAdvanced}`}
            </button>
            {showAdvanced && (
              <div className="flex flex-col gap-2 mt-1 pl-3 border-l border-border">
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="text-[10px] text-muted">
                      {t.registry.text.fontFilenameLabel}
                    </label>
                    <ZplCmd cmd="^A@" />
                  </div>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="ARIAL.TTF"
                    value={p.printerFontName ?? ""}
                    onChange={(e) =>
                      onChange({
                        printerFontName: e.target.value || undefined,
                        fontId: e.target.value ? undefined : p.fontId,
                      })
                    }
                  />
                  {fontLoaded && (
                    <span className="text-[10px] text-accent font-mono">
                      {t.registry.text.fontLoaded}
                    </span>
                  )}
                  {fontHasBytes && !fontLoaded && (
                    <span className="text-[10px] text-warning font-mono">{t.fonts.faceRejected}</span>
                  )}
                  {fontAssignedButMissing && (
                    <>
                      <span className="text-[10px] text-muted font-mono">
                        {t.registry.text.fontMissing}
                      </span>
                      <input
                        ref={fileRef}
                        type="file"
                        accept={FONT_FILE_ACCEPT}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleFontUpload(file);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        className={buttonCls}
                        onClick={() => fileRef.current?.click()}
                        disabled={uploading}
                      >
                        {uploading
                          ? t.registry.text.uploadingFont
                          : t.registry.text.uploadFont}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </SectionCard>

        {!isSerial && <TextModeSection props={p} onChange={onChange} />}
      </>
    );
  },
};
