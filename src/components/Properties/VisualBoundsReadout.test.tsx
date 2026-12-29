// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { LabelObject } from "@zplab/core/types/Group";
import type { PageLabel } from "@zplab/core/types/LabelConfig";
import { VisualBoundsReadout } from "./VisualBoundsReadout";

afterEach(cleanup);

const label = { widthMm: 101.6, heightMm: 50.8, dpmm: 8 } as PageLabel;

describe("VisualBoundsReadout", () => {
  it("shows the selection's model bounds in the selected unit", () => {
    const objects: LabelObject[] = [{
      id: "box",
      type: "box",
      x: 16,
      y: 24,
      rotation: 0,
      props: { width: 80, height: 40, thickness: 1, filled: false, color: "B", rounding: 0 },
    }];
    const view = render(
      <VisualBoundsReadout objects={objects} selectedIds={["box"]} label={label} unit="mm" />,
    );

    expect((view.getByRole("textbox", { name: "X" }) as HTMLInputElement).value).toBe("2");
    expect((view.getByRole("textbox", { name: "Y" }) as HTMLInputElement).value).toBe("3");
    expect((view.getByRole("textbox", { name: "Width" }) as HTMLInputElement).value).toBe("10");
    expect((view.getByRole("textbox", { name: "Height" }) as HTMLInputElement).value).toBe("5");
  });

  it("marks bounds that rely on fallback estimates", () => {
    const objects: LabelObject[] = [{
      id: "text",
      type: "text",
      x: 0,
      y: 0,
      rotation: 0,
      props: { content: "Hello", fontHeight: 30, fontWidth: 0, rotation: "N" },
    }];
    const view = render(
      <VisualBoundsReadout objects={objects} selectedIds={["text"]} label={label} unit="mm" />,
    );

    expect(view.getByText("Visual rendering approximate; dimensions may differ from the ZPL print")).toBeTruthy();
  });
});
