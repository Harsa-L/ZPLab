// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { TextProps } from "@zplab/core/registry/text";
import en from "../../locales/en";
import { TextModeSection } from "./TextModeSection";

afterEach(cleanup);

describe("TextModeSection", () => {
  it("warns when wrapped ^TB content exceeds its clip height", () => {
    const props: TextProps = {
      content: "A\nB",
      fontHeight: 30,
      fontWidth: 0,
      rotation: "N",
      textMode: "tb",
      blockWidth: 100,
      blockHeight: 30,
    };
    const warning = en.registry.text.blockLinesExceededFmt
      .replaceAll("{n}", "2")
      .replaceAll("{max}", "1");

    const view = render(<TextModeSection props={props} onChange={() => undefined} />);

    expect(view.getByText(warning)).toBeTruthy();
  });
});
