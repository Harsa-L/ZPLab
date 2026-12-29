// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LabelObject } from "@zplab/core/types/Group";
import { DesignScriptsSection } from "./DesignScriptsSection";
import { cleanup } from "@testing-library/react";

const object: LabelObject = {
  id: "text-1",
  type: "text",
  x: 0,
  y: 0,
  rotation: 0,
  props: { content: "«name»", fontHeight: 20, fontWidth: 0, rotation: "N" },
};

afterEach(cleanup);

describe("DesignScriptsSection", () => {
  it("validates and saves declarative rules, while showing invalid expressions", () => {
    const onChange = vi.fn();
    render(<DesignScriptsSection object={object} onChange={onChange} />);
    const editor = screen.getByRole("textbox", { name: "Script program JSON" });

    fireEvent.change(editor, {
      target: {
        value: JSON.stringify({
          version: 1,
          rules: [{
            id: "uppercase",
            set: { "props.content": { upper: [{ var: "object.props.content" }] } },
          }],
        }),
      },
    });

    expect(onChange).toHaveBeenLastCalledWith({
      version: 1,
      rules: [{
        id: "uppercase",
        enabled: true,
        scope: "self",
        set: { "props.content": { upper: [{ var: "object.props.content" }] } },
      }],
    });

    fireEvent.change(editor, {
      target: { value: JSON.stringify({ version: 1, rules: [{ id: "unsafe", set: { content: { eval: [] } } }] }) },
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toContain("Unsupported expression operator");
  });
});
