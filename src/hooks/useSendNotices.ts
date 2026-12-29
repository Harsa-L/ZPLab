import { deliveryNotices, exportPrinterImpact, printerImpactNotices } from "../lib/exportImpact";
import { sendZpl } from "../lib/sendZpl";
import { selectCanBatchExport, useLabelStore } from "../store/labelStore";
import { useT } from "./useT";
import { exportableLeaves } from "@zplab/core/types/Group";
import { hasCanvasOnlyTypography } from "@zplab/core/registry/text";
import { DesignScriptExecutionError } from "@zplab/core/lib/designScripts";

const SCRIPT_ERROR_PREFIX = "\u0000design-script-error:";

/** What the bytes about to go out do to the printer, synchronously, because the banner must exist the
 *  moment the send button goes live. */
export function useSendNotices(): readonly string[] {
  const t = useT();
  const pages = useLabelStore((s) => s.pages);
  const currentPageIndex = useLabelStore((s) => s.currentPageIndex);
  const batch = useLabelStore(selectCanBatchExport);
  const output = useLabelStore((s) => {
    try {
      return sendZpl(s, 1);
    } catch (error) {
      if (!(error instanceof DesignScriptExecutionError)) throw error;
      return `${SCRIPT_ERROR_PREFIX}${error.message}`;
    }
  });
  if (output.startsWith(SCRIPT_ERROR_PREFIX)) {
    return [output.slice(SCRIPT_ERROR_PREFIX.length)];
  }

  // A batch recalls one page, so only that page's delivery is at stake.
  const printed = batch ? pages.slice(currentPageIndex, currentPageIndex + 1) : pages;
  const needsRaster = printed.some((page) =>
    exportableLeaves(page.objects).some((obj) =>
      obj.type === "text" && hasCanvasOnlyTypography(obj.props),
    ),
  );
  return [
    ...(needsRaster ? [t.preflight.canvasTypography] : []),
    ...printerImpactNotices(exportPrinterImpact(output), t),
    ...deliveryNotices(printed, t),
  ];
}
