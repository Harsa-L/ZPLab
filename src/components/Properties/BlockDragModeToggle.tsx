import { useT } from "../../hooks/useT";
import { labelCls } from "./styles";
import type { TextProps } from "@zplab/core/registry/text";

/** Per-object resize policy shared by the ^FB and ^TB panels. */
export function BlockDragModeToggle({
  value,
  onChange,
}: {
  value: NonNullable<TextProps["textResizeMode"]>;
  onChange: (mode: NonNullable<TextProps["textResizeMode"]>) => void;
}) {
  const t = useT();
  const options: { mode: NonNullable<TextProps["textResizeMode"]>; label: string }[] = [
    { mode: "frame", label: t.registry.text.dragModeFrame },
    { mode: "glyph", label: t.registry.text.dragModeGlyph },
    {
      mode: "both",
      label: `${t.registry.text.dragModeFrame} + ${t.registry.text.dragModeGlyph}`,
    },
  ];
  return (
    <div className="flex items-center justify-between gap-2">
      <label className={labelCls}>{t.registry.text.dragMode}</label>
      <div className="flex rounded border border-border overflow-hidden text-xs" role="group" aria-label={t.registry.text.dragMode}>
        {options.map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
            className={`px-2 py-0.5 transition-colors ${
              value === mode ? "bg-accent text-surface" : "text-muted hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
