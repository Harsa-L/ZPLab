// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import { useZplImportExport } from "./useZplImportExport";
import { useLabelStore } from "../store/labelStore";
import type { Page } from "@zplab/core/types/Group";
import * as labelImage from "../lib/labelImage";
import * as printSheet from "../lib/printSheet";

const pages: Page[] = [
  {
    objects: [
      {
        id: "q", type: "qrcode", x: 10, y: 10, rotation: 90,
        props: { content: "https://example.test", magnification: 4, errorCorrection: "M", model: 2, rotation: "R" },
      } as never,
    ],
  },
];

beforeEach(() => {
  vi.restoreAllMocks();
  useLabelStore.setState({
    label: { widthMm: 70, heightMm: 40, dpmm: 8 },
    pages,
    variables: [],
    currentPageIndex: 0,
    selectedIds: [],
    dataset: null,
    columnMapping: null,
    previewMode: { status: "idle" },
    outputSource: "label",
    keepExportMetadata: false,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("direct-print ZPL and the sidecar setting", () => {
  it("hands the printer plain ZPL by default", () => {
    const { result } = renderHook(() => useZplImportExport({ current: null }));
    const zpl = result.current.currentZpl();
    expect(zpl).not.toContain("ZPLab:");
    expect(zpl).toContain("^GFA");
  });

  describe("system print", () => {
    it("uses the local canvas and the label's physical dimensions regardless of the preview renderer", async () => {
      useLabelStore.setState({
        previewProvider: "labelary",
        label: { widthMm: 70, heightMm: 40, dpmm: 8 },
      });
      vi.spyOn(labelImage, "renderLabelImageUrl").mockResolvedValue("blob:canvas");
      const print = vi.spyOn(printSheet, "printLabel").mockResolvedValue();
      const { result } = renderHook(() => useZplImportExport({ current: null }));

      await result.current.handlePrint();

      expect(labelImage.renderLabelImageUrl).toHaveBeenCalledWith(
        "none",
        expect.objectContaining({ label: expect.objectContaining({ widthMm: 70, heightMm: 40 }) }),
        expect.objectContaining({ captureCanvas: expect.any(Function) }),
      );
      expect(print).toHaveBeenCalledWith("blob:canvas", { widthMm: 70, heightMm: 40 });
    });
  });

  it("keeps the metadata once the user opted in", () => {
    useLabelStore.setState({ keepExportMetadata: true });
    const { result } = renderHook(() => useZplImportExport({ current: null }));
    expect(result.current.currentZpl()).toContain("^FXZPLab:");
  });
});
