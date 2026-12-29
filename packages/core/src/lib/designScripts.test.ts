import { describe, expect, it } from "vitest";
import { applyDesignScripts } from "./designScripts";
import { designScriptProgramSchema } from "../types/DesignScript";
import type { LabelObject } from "../types/Group";
import type { Variable } from "../types/Variable";

const variables: Variable[] = [
  { id: "name-var", name: "name", fnNumber: 1, defaultValue: "" },
  { id: "optional-var", name: "optional", fnNumber: 2, defaultValue: "" },
];

const active = {
  headers: ["name", "optional", "quantity"],
  row: ["WIDGET", "", "12"],
  mapping: { bindings: { "name-var": "name", "optional-var": "optional" } },
  rowIndex: 3,
};

const group: LabelObject = {
  id: "group",
  type: "group",
  x: 0,
  y: 0,
  rotation: 0,
  scripts: {
    version: 1,
    rules: [
      {
        id: "format-name",
        enabled: true,
        scope: "descendants",
        when: { "===": [{ var: "object.id" }, "name"] },
        set: {
          "props.content": { cat: [{ var: "object.props.content" }, " SALE"] },
          "props.fontHeight": { if: [{ ">": [{ var: "data.quantity" }, 10] }, 30, 14] },
          x: { "+": [{ var: "label.widthMm" }, 10] },
        },
      },
      {
        id: "hide-empty",
        enabled: true,
        scope: "descendants",
        when: {
          and: [
            { "===": [{ var: "object.id" }, "optional"] },
            { "===": [{ var: "data.optional" }, ""] },
          ],
        },
        set: { visible: false, includeInExport: false },
      },
    ],
  },
  children: [
    {
      id: "name",
      type: "text",
      x: 1,
      y: 2,
      rotation: 0,
      props: { content: "WIDGET", fontHeight: 20, fontWidth: 0, rotation: "N" },
    },
    {
      id: "optional",
      type: "text",
      x: 1,
      y: 20,
      rotation: 0,
      props: { content: "", fontHeight: 20, fontWidth: 0, rotation: "N" },
    },
  ],
};

describe("design script sandbox", () => {
  it("runs group-scoped row rules against descendants and leaves the template immutable", () => {
    const result = applyDesignScripts([group], {
      variables,
      active,
      label: { widthMm: 100, heightMm: 60 },
      pageIndex: 0,
      rowIndex: 3,
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.objects[0]).not.toBe(group);
    expect((result.objects[0] as Extract<LabelObject, { type: "group" }>).children[0]).toMatchObject({
      x: 110,
      props: { content: "WIDGET SALE", fontHeight: 30 },
    });
    expect((result.objects[0] as Extract<LabelObject, { type: "group" }>).children[1]).toMatchObject({
      visible: false,
      includeInExport: false,
    });
    expect((group as Extract<LabelObject, { type: "group" }>).children[0]).toMatchObject({
      x: 1,
      props: { content: "WIDGET", fontHeight: 20 },
    });
  });

  it("rejects executable operators and writes to identity or prototype paths", () => {
    const base = {
      version: 1,
      rules: [{ id: "bad", enabled: true, scope: "self", set: { visible: true } }],
    };
    expect(
      designScriptProgramSchema.safeParse({
        ...base,
        rules: [{ ...base.rules[0], when: { eval: ["globalThis.process.exit()"] } }],
      }).success,
    ).toBe(false);
    expect(
      designScriptProgramSchema.safeParse({
        ...base,
        rules: [{ id: "identity", enabled: true, scope: "self", set: { id: "changed" } }],
      }).success,
    ).toBe(false);
    expect(
      designScriptProgramSchema.safeParse({
        ...base,
        rules: [{ id: "prototype", enabled: true, scope: "self", set: { "props.__proto__.polluted": true } }],
      }).success,
    ).toBe(false);
    const unsafeLiteral = JSON.parse('{"__proto__":true}') as Record<string, unknown>;
    expect(
      designScriptProgramSchema.safeParse({
        version: 1,
        rules: [{
          id: "literal",
          enabled: true,
          scope: "self",
          set: { "props.content": { literal: unsafeLiteral } },
        }],
      }).success,
    ).toBe(false);
  });

  it("reports invalid assignments and does not partially apply the rule", () => {
    const invalid: LabelObject = {
      id: "scripted",
      type: "text",
      x: 1,
      y: 2,
      rotation: 0,
      scripts: {
        version: 1,
        rules: [
          {
            id: "invalid-font-size",
            enabled: true,
            scope: "self",
            set: { "props.fontHeight": "large", visible: false },
          },
        ],
      },
      props: { content: "x", fontHeight: 20, fontWidth: 0, rotation: "N" },
    };

    const result = applyDesignScripts([invalid], {
      variables: [],
      active: null,
      label: {},
      pageIndex: 0,
      rowIndex: -1,
    });
    expect(result.diagnostics).toHaveLength(1);
    expect(result.objects[0]).not.toHaveProperty("visible");
    expect(result.objects[0]).toMatchObject({ props: { fontHeight: 20 } });
  });

  it("validates property domains and rejects unknown object properties", () => {
    const invalid: LabelObject = {
      id: "scripted-enum",
      type: "text",
      x: 1,
      y: 2,
      rotation: 0,
      scripts: {
        version: 1,
        rules: [{
          id: "invalid-rotation",
          enabled: true,
          scope: "self",
          set: { "props.rotation": "SIDEWAYS" },
        }],
      },
      props: { content: "x", fontHeight: 20, fontWidth: 0, rotation: "N" },
    };
    const unsupported: LabelObject = {
      ...invalid,
      id: "scripted-unknown",
      scripts: {
        version: 1,
        rules: [{
          id: "unknown-property",
          enabled: true,
          scope: "self",
          set: { "props.notAProperty": "x" },
        }],
      },
    };

    for (const object of [invalid, unsupported]) {
      const result = applyDesignScripts([object], {
        variables: [],
        active: null,
        label: {},
        pageIndex: 0,
        rowIndex: -1,
      });
      expect(result.diagnostics).toHaveLength(1);
      expect(result.objects[0]).toBe(object);
    }
  });
});
