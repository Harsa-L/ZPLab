// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MultiTextTypography } from "./MultiTextTypography";
import type { LeafObject } from "@zplab/core/types/Group";
import type { TextProps } from "@zplab/core/registry/text";

afterEach(cleanup);

const text = (id: string, props: Partial<TextProps>): Extract<LeafObject, { type: "text" }> => ({
  id,
  type: "text",
  x: 0,
  y: 0,
  rotation: 0,
  props: { content: id, fontHeight: 32, fontWidth: 0, rotation: "N", ...props },
});

describe("MultiTextTypography", () => {
  it("shows mixed values and applies one formatting patch to the selected text objects", () => {
    const onApply = vi.fn();
    const objects = [
      text("a", { fontWeight: 400, underline: true, textColor: "#ff0000" }),
      text("b", { fontHeight: 48, fontWeight: 700, underline: false, textColor: "#0000ff" }),
    ];
    const view = render(<MultiTextTypography objects={objects} dpmm={8} onApply={onApply} />);

    expect(view.getByRole("spinbutton", { name: "Point size (pt)" }).getAttribute("placeholder")).toBe("Mixed");
    expect((view.getByRole("combobox", { name: "Font weight" }) as HTMLSelectElement).value).toBe("mixed");
    expect(view.getByRole("button", { name: "Underline" }).getAttribute("aria-pressed")).toBe("false");

    fireEvent.change(view.getByRole("combobox", { name: "Font weight" }), { target: { value: "600" } });
    expect(onApply).toHaveBeenLastCalledWith({ fontWeight: 600, bold: undefined });

    fireEvent.click(view.getByRole("button", { name: "Underline" }));
    expect(onApply).toHaveBeenLastCalledWith({ underline: true });

    fireEvent.change(view.getByRole("combobox", { name: "Text case" }), { target: { value: "uppercase" } });
    expect(onApply).toHaveBeenLastCalledWith({ textTransform: "uppercase" });

    fireEvent.change(view.getByRole("combobox", { name: "Vertical alignment" }), { target: { value: "middle" } });
    expect(onApply).toHaveBeenLastCalledWith({ verticalAlign: "middle" });

    fireEvent.change(view.getByRole("combobox", { name: "Justify" }), { target: { value: "C" } });
    expect(onApply).toHaveBeenLastCalledWith({ blockJustify: "C" });

    fireEvent.change(view.getByRole("combobox", { name: "Drag resizes" }), { target: { value: "both" } });
    expect(onApply).toHaveBeenLastCalledWith({ textResizeMode: "both" });
  });
});
