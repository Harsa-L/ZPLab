import { describe, expect, it } from "vitest";
import { generateBatchZpl } from "./zplGenerator";
import { pageLabelConfig } from "../types/Group";
import { applyBindingToTree } from "./variableBinding";
import { applyDesignScripts } from "./designScripts";
import type { LabelObject } from "../types/Group";
import type { LabelConfig } from "../types/LabelConfig";

const label: LabelConfig = { widthMm: 50, heightMm: 30, dpmm: 8 };
const variables = [{ id: "v1", name: "name", fnNumber: 1, defaultValue: "" }];
const rows = {
  headers: ["name", "size"],
  rows: [["ALPHA", "large"], ["BETA", "small"]],
};
const mapping = { bindings: { v1: "name" } };
const objects: LabelObject[] = [{
  id: "text",
  type: "text",
  x: 10,
  y: 10,
  rotation: 0,
  scripts: {
    version: 1,
    rules: [{
      id: "format-row",
      enabled: true,
      scope: "self",
      set: {
        "props.content": { cat: [{ var: "object.props.content" }, "!"] },
        "props.fontHeight": {
          if: [{ "===": [{ var: "data.size" }, "large"] }, 40, 20],
        },
        x: { "+": [{ var: "rowIndex" }, 10] },
      },
    }],
  },
  props: {
    content: "«name»",
    fontHeight: 20,
    fontWidth: 0,
    fontId: "0",
    rotation: "N",
  },
} as unknown as LabelObject];

describe("batch ZPL with design scripts", () => {
  it("evaluates row scripts and expands scripts into concrete labels", () => {
    const zpl = generateBatchZpl(
      pageLabelConfig(label, { storedFormatPath: "E:JOB.ZPL" }),
      objects,
      variables,
      rows,
      mapping,
    );

    expect(zpl).not.toContain("^DF");
    expect(zpl).not.toContain("^XF");
    expect(zpl).not.toContain("^FN1");
    const labels = zpl.split("^XA").slice(1);
    expect(labels).toHaveLength(2);
    expect(labels[0]).toContain("^FDALPHA!^FS");
    expect(labels[0]).toContain("^FO10,16");
    expect(labels[0]).toContain("^A0N,40,0");
    expect(labels[1]).toContain("^FDBETA!^FS");
    expect(labels[1]).toContain("^FO11,13");
    expect(labels[1]).toContain("^A0N,20,0");
  });

  it("uses the same bound values and row context for an individual preview", () => {
    const active = {
      headers: rows.headers,
      row: rows.rows[0]!,
      mapping: { ...mapping, headerSnapshot: rows.headers },
      rowIndex: 0,
    };
    const bound = applyBindingToTree(objects, variables, active);
    const resolved = applyDesignScripts(bound, {
      variables,
      active,
      label,
      pageIndex: 0,
      rowIndex: 0,
    });

    expect(resolved.diagnostics).toEqual([]);
    expect(resolved.objects[0]).toMatchObject({
      x: 10,
      props: { content: "ALPHA!", fontHeight: 40 },
    });
    expect(objects[0]).toMatchObject({
      x: 10,
      props: { content: "«name»", fontHeight: 20 },
    });
  });
});
