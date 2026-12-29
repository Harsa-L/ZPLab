import { generateBatchZpl, generateMultiPageZPL } from "@zplab/core/lib/zplGenerator";
import { applyBindingToTree, clockCtxFromLabel } from "@zplab/core/lib/variableBinding";
import { applyDesignScripts, hasDesignScripts, throwOnDesignScriptErrors } from "@zplab/core/lib/designScripts";
import { ctrlParityFor } from "@zplab/core/registry";
import { zplForExport } from "@zplab/core/lib/zplLabelMeta";
import { pageLabelConfig } from "@zplab/core/types/Group";
import {
  currentObjects,
  currentPageLabel,
  selectBatchInputs,
  selectKeepExportMetadata,
  type LabelState,
} from "../store/labelStore";

/** The bytes a label send carries: batch form while a dataset is mapped, the document emit otherwise.
 *  The send and the notices above its button read this one derivation, so they cannot name different jobs.
 *  `sampleRows` caps the recall blocks for a caller that reads the commands and not the data. */
export function sendZpl(s: LabelState, sampleRows?: number): string {
  const batch = selectBatchInputs(s);
  if (!batch) {
    if (!s.pages.some((page) => hasDesignScripts(page.objects))) {
      return zplForExport(generateMultiPageZPL(s.label, s.pages, s.variables), selectKeepExportMetadata(s));
    }
    const resolvedPages = s.pages.map((page, pageIndex) => {
      const pageLabel = pageLabelConfig(s.label, page);
      const bound = applyBindingToTree(
        page.objects,
        s.variables,
        null,
        "preview",
        clockCtxFromLabel(pageLabel),
        ctrlParityFor,
        true,
      );
      const scripts = applyDesignScripts(bound, {
        variables: s.variables,
        active: null,
        label: pageLabel,
        pageIndex,
        rowIndex: -1,
      });
      throwOnDesignScriptErrors(scripts.diagnostics);
      return {
        ...page,
        objects: scripts.objects,
      };
    });
    return zplForExport(
      generateMultiPageZPL(s.label, resolvedPages, s.variables),
      selectKeepExportMetadata(s),
    );
  }
  const dataset =
    sampleRows === undefined ? batch.dataset : { ...batch.dataset, rows: batch.dataset.rows.slice(0, sampleRows) };
  return zplForExport(
    generateBatchZpl(currentPageLabel(s), currentObjects(s), s.variables, dataset, batch.mapping),
    selectKeepExportMetadata(s),
  );
}
