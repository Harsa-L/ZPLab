import { useSyncExternalStore } from "react";
import type { LabelObject } from "@zplab/core/types/Group";
import { getAllLeaves, findObjectById } from "@zplab/core/types/Group";
import { boundsAreApprox, selectionUnionDots } from "@zplab/core/lib/objectBounds";
import type { PageLabel } from "@zplab/core/types/LabelConfig";
import { effectiveDpmm } from "@zplab/core/types/LabelConfig";
import { dotsToUnit, unitLabel } from "@zplab/core/lib/units";
import type { Unit } from "@zplab/core/lib/units";
import { useT } from "../../hooks/useT";
import { getMeasuredSnapshot, subscribeMeasuredBounds } from "../../lib/measuredBoundsCache";
import { inputCls, labelCls } from "./styles";

interface Props {
  objects: LabelObject[];
  selectedIds: readonly string[];
  label: PageLabel;
  unit: Unit;
}

function formatDimension(dots: number, dpmm: number, unit: Unit): string {
  const value = dotsToUnit(dots, dpmm, unit);
  return String(Math.round(value * 100) / 100);
}

/** Displays the same model-space bounds used by selection handles and alignment. */
export function VisualBoundsReadout({ objects, selectedIds, label, unit }: Props) {
  const t = useT();
  const measured = useSyncExternalStore(
    subscribeMeasuredBounds,
    getMeasuredSnapshot,
    getMeasuredSnapshot,
  );
  const bounds = selectionUnionDots(objects, selectedIds, { label, measured });
  if (!bounds) return null;

  const selectedLeaves = selectedIds.flatMap((id) => {
    const selected = findObjectById(objects, id);
    return selected ? getAllLeaves([selected]) : [];
  });
  const approximate = selectedLeaves.some((object) => boundsAreApprox(object, measured));
  const dpmm = effectiveDpmm(label);
  const values = [
    { label: t.properties.x, value: bounds.x },
    { label: t.properties.y, value: bounds.y },
    { label: t.label.width, value: bounds.width },
    { label: t.label.height, value: bounds.height },
  ];

  return (
    <div
      className="grid grid-cols-4 gap-1"
      role="group"
      aria-label={t.properties.positionSection}
      title={approximate ? t.properties.visualApproxUnverifiedHint : undefined}
    >
      {values.map(({ label: valueLabel, value }) => (
        <label key={valueLabel} className="flex min-w-0 flex-col gap-1">
          <span className={`${labelCls} truncate`}>{valueLabel}</span>
          <input
            type="text"
            readOnly
            className={`${inputCls} truncate`}
            aria-label={valueLabel}
            value={formatDimension(value, dpmm, unit)}
          />
        </label>
      ))}
      {approximate && (
        <span className="col-span-4 text-[10px] text-muted">
          {t.properties.visualApproxUnverifiedHint}
        </span>
      )}
      <span className="sr-only">{unitLabel(unit)}</span>
    </div>
  );
}
