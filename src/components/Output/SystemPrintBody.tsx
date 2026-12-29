import { useT } from "../../hooks/useT";
import { primaryButtonCls } from "../ui/formStyles";

/** The system way's body, with no device to pick and nothing to address. */
export function SystemPrintBody({ onPrint, rendering }: { onPrint: () => void; rendering: boolean }) {
  const t = useT();
  const loc = t.zebraPrint;
  return (
    <div className="flex flex-col gap-3 p-4" aria-busy={rendering || undefined}>
      <p className="text-[10px] text-muted">
        {loc.waySystem}
      </p>
      <p aria-live="polite" className="font-mono text-[10px] text-muted min-h-4">
        {rendering ? loc.systemRendering : ""}
      </p>
      <div className="flex justify-end">
        <button onClick={onPrint} disabled={rendering} className={primaryButtonCls}>
          {loc.kindPrint}
        </button>
      </div>
    </div>
  );
}
