import { describe, it, expect, beforeEach } from "vitest";
import { exportPrinterImpact } from "./exportImpact";
import { sendZpl } from "./sendZpl";
import { useLabelStore } from "../store/labelStore";
import { importZplText } from "@zplab/core/lib/zplImportService";
import type { Page } from "@zplab/core/types/Group";
import { DesignScriptExecutionError } from "@zplab/core/lib/designScripts";

const pages: Page[] = [
  { objects: [{ id: "t", type: "text", x: 10, y: 10, rotation: 0, props: { content: "[sku]", fontHeight: 30 } } as never] },
];
const dataset = {
  headers: ["sku"],
  rows: [["A1"], ["B2"], ["C3"]],
  source: { kind: "csv" as const, filename: "t.csv", importedAt: "", encoding: "utf-8", delimiter: ",", rowCount: 3 },
  activeRowIndex: 0,
};

beforeEach(() => {
  useLabelStore.setState({
    label: { widthMm: 50, heightMm: 30, dpmm: 8 },
    pages,
    currentPageIndex: 0,
    variables: [{ id: "v1", name: "sku", fnNumber: 1, defaultValue: "" }],
    dataset: null,
    columnMapping: null,
    keepExportMetadata: false,
  });
});

describe("sendZpl", () => {
  it("emits the document when no dataset is mapped", () => {
    const zpl = sendZpl(useLabelStore.getState());
    expect(zpl).toContain("^FD[sku]");
    expect(zpl).not.toContain("^XF");
  });

  it("runs scripts against variable defaults for a one-off print", () => {
    useLabelStore.setState({
      pages: [{
        objects: [{
          id: "t",
          type: "text",
          x: 10,
          y: 10,
          rotation: 0,
          props: {
            content: "REMOVE",
            fontHeight: 30,
            fontWidth: 0,
          },
          scripts: {
            version: 1,
            rules: [{
              id: "remove-default",
              enabled: true,
              scope: "self",
              set: {
                "props.content": {
                  replace: [{ var: "object.props.content" }, "REMOVE", ""],
                },
                visible: false,
                includeInExport: false,
              },
            }],
          },
        } as never],
      }],
    });

    const zpl = sendZpl(useLabelStore.getState());

    expect(zpl).not.toContain("^FDREMOVE");
    expect(zpl).not.toContain("^FN");
  });

  it("aborts output instead of silently printing when a script assignment is invalid", () => {
    useLabelStore.setState({
      pages: [{
        objects: [{
          id: "t",
          type: "text",
          x: 10,
          y: 10,
          rotation: 0,
          props: { content: "PRINT", fontHeight: 30, fontWidth: 0 },
          scripts: {
            version: 1,
            rules: [{
              id: "bad-font-size",
              enabled: true,
              scope: "self",
              set: { "props.fontHeight": "large" },
            }],
          },
        } as never],
      }],
    });

    expect(() => sendZpl(useLabelStore.getState())).toThrow(DesignScriptExecutionError);
  });

  it("regenerates an imported source overlay when a script changes field content", () => {
    const imported = importZplText("^XA^FO10,10^A0N,30,30^FDREMOVE-ME^FS^XZ", 8);
    const page = imported.pages[0];
    if (!page) throw new Error("Expected one imported page");
    const text = page.objects[0];
    if (!text || text.type === "group") throw new Error("Expected one imported text field");
    useLabelStore.setState({
      label: { ...useLabelStore.getState().label, ...imported.labelConfig },
      pages: [{
        ...page,
        objects: [{
          ...text,
          props: {
            ...text.props,
          },
          scripts: {
            version: 1,
            rules: [{
              id: "remove-prefix",
              enabled: true,
              scope: "self",
              set: {
                "props.content": {
                  replace: [{ var: "object.props.content" }, "REMOVE-", ""],
                },
              },
            }],
          },
        } as unknown as Page["objects"][number]],
      }],
      variables: [],
      dataset: null,
      columnMapping: null,
    });

    const zpl = sendZpl(useLabelStore.getState());

    expect(zpl).toContain("^FDME^FS");
    expect(zpl).not.toContain("^FDREMOVE-ME^FS");
  });

  it("emits the batch job once a dataset is mapped", () => {
    useLabelStore.setState({ dataset, columnMapping: { bindings: { v1: "sku" }, headerSnapshot: ["sku"] } });
    const zpl = sendZpl(useLabelStore.getState());

    expect(zpl).toContain("^DFR:LBL.ZPL");
    expect(zpl.match(/\^XFR:LBL\.ZPL/g)).toHaveLength(3);
  });

  it("keeps the printer impact of the whole job in a one-row sample", () => {
    useLabelStore.setState({ dataset, columnMapping: { bindings: { v1: "sku" }, headerSnapshot: ["sku"] } });
    const s = useLabelStore.getState();

    expect(sendZpl(s, 1).match(/\^XFR:LBL\.ZPL/g)).toHaveLength(1);
    expect(exportPrinterImpact(sendZpl(s, 1))).toEqual(exportPrinterImpact(sendZpl(s)));
  });
});
