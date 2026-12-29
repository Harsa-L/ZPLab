import { describe, expect, it } from "vitest";
import { buildPreviewZpl } from "./printPreview";
import { generateBatchZpl } from "@zplab/core/lib/zplGenerator";
import type { PageLabel } from "@zplab/core/types/LabelConfig";
import type { LabelObject } from "@zplab/core/types/Group";
import { applyBindingToTree } from "@zplab/core/lib/variableBinding";
import { applyDesignScripts } from "@zplab/core/lib/designScripts";

const label = { widthMm: 100, heightMm: 50, dpmm: 8 } as PageLabel;

const blankBarcode = (): LabelObject[] => [
  {
    id: "bc",
    type: "code128",
    x: 10,
    y: 10,
    rotation: 0,
    props: { content: "", height: 80, moduleWidth: 2, printInterpretation: false, checkDigit: false, rotation: "N" },
  } as LabelObject,
];

describe("buildPreviewZpl blank-field samples", () => {
  it("overlay opt-in renders a blank barcode with its symbology sample", () => {
    const zpl = buildPreviewZpl(label, blankBarcode(), [], null, { blankSamples: true });
    expect(zpl).toContain("^FD12345678^FS");
  });

  it("default (print path) keeps the blank ^FD so sample data never prints", () => {
    const zpl = buildPreviewZpl(label, blankBarcode(), [], null);
    expect(zpl).toContain("^FD^FS");
    expect(zpl).not.toContain("^FD12345678^FS");
  });

  it("emits the page's ^JM so a diverging page previews at its own density", () => {
    const zpl = buildPreviewZpl({ ...label, jmDensity: "B" }, blankBarcode(), [], null);
    expect(zpl).toContain("^JMB");
  });

  it("blank text has no sample and stays blank even with the opt-in", () => {
    const text = [
      {
        id: "t",
        type: "text",
        x: 10,
        y: 10,
        rotation: 0,
        props: { content: "", fontHeight: 30, fontWidth: 0, rotation: "N" },
      } as LabelObject,
    ];
    const zpl = buildPreviewZpl(label, text, [], null, { blankSamples: true });
    expect(zpl).toContain("^FD^FS");
  });
});

describe("buildPreviewZpl metadata", () => {
  it("never carries ZPLab metadata: a preview is rendered, not re-imported", () => {
    const zpl = buildPreviewZpl(label, blankBarcode(), [], null);
    expect(zpl).not.toContain("ZPLab:");
    expect(zpl).toContain("^PW800");
  });
});

describe("buildPreviewZpl design scripts", () => {
  it("applies the same row-bound string transformation in preview and batch output", () => {
    const text: LabelObject[] = [{
      id: "t",
      type: "text",
      x: 10,
      y: 10,
      rotation: 0,
      props: {
        content: "«name»",
        fontHeight: 30,
        fontWidth: 0,
        rotation: "N",
      },
      scripts: {
        version: 1,
        rules: [{
          id: "remove-word",
          enabled: true,
          scope: "self",
          set: {
            "props.content": {
              replace: [{ var: "object.props.content" }, "REMOVE", ""],
            },
          },
        }],
      },
    } as LabelObject];
    const variables = [{ id: "v1", name: "name", fnNumber: 1, defaultValue: "" }];
    const active = {
      headers: ["name"],
      row: ["REMOVE"],
      mapping: { bindings: { v1: "name" }, headerSnapshot: ["name"] },
      rowIndex: 0,
    };

    const zpl = buildPreviewZpl(label, text, variables, active);
    const batch = generateBatchZpl(
      label,
      text,
      variables,
      { headers: ["name"], rows: [["REMOVE"]] },
      { bindings: { v1: "name" } },
    );

    expect(zpl).toContain("^FD^FS");
    expect(batch).toContain("^FD^FS");
    expect(zpl).not.toContain("^FDREMOVE");
  });

  it("can conditionally update geometry and typography from row data", () => {
    const text: LabelObject[] = [{
      id: "t",
      type: "text",
      x: 10,
      y: 10,
      rotation: 0,
      props: {
        content: "«name»",
        fontHeight: 20,
        fontWidth: 0,
        rotation: "N",
        textMode: "fb",
        blockWidth: 50,
        blockLines: 1,
      },
      scripts: {
        version: 1,
        rules: [{
          id: "resize-row",
          enabled: true,
          scope: "self",
          set: {
            x: { "+": [{ var: "rowIndex" }, 10] },
            "props.fontHeight": {
              if: [{ ">": [{ len: [{ var: "object.props.content" }] }, 10] }, 12, 20],
            },
          },
        }],
      },
    } as LabelObject];
    const variables = [{ id: "v1", name: "name", fnNumber: 1, defaultValue: "" }];
    const value = "ONE TWO THREE FOUR FIVE SIX";
    const active = {
      headers: ["name"],
      row: [value],
      mapping: { bindings: { v1: "name" }, headerSnapshot: ["name"] },
      rowIndex: 1,
    };
    const preview = buildPreviewZpl(label, text, variables, active);
    const batch = generateBatchZpl(
      label,
      text,
      variables,
      { headers: ["name"], rows: [[value], [value]] },
      { bindings: { v1: "name" } },
    );
    const batchRow = batch.split("^XA").slice(1)[1] ?? "";
    const resolved = applyDesignScripts(
      applyBindingToTree(text, variables, active),
      { variables, active, label, pageIndex: 0, rowIndex: 1 },
    );

    expect(resolved.diagnostics).toEqual([]);
    expect(resolved.objects[0]).toMatchObject({
      x: 11,
      props: { fontHeight: 12 },
    });
    expect(preview).toContain("^FO11,12");
    expect(batchRow).toContain("^FO11,12");
    expect(preview).toContain("^A0N,12,0");
    expect(batchRow).toContain("^A0N,12,0");
  });
});

describe("buildPreviewZpl and a stored format", () => {
  it("never emits ^DF, since a render must print", () => {
    const zpl = buildPreviewZpl({ ...label, storedFormatPath: "E:LBL.ZPL" } as PageLabel, blankBarcode(), [], null);
    expect(zpl).not.toContain("^DF");
    expect(zpl.startsWith("^XA")).toBe(true);
  });
});
