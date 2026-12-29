import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  saveTextFile,
  pickFileBytes,
  acceptAttr,
  ZPL_SAVE_FILTERS,
  ZPL_FILTER,
  DESIGN_FILTER,
  type FileFilter,
} from "./fileDialogs";

vi.mock("./platform", () => ({ isDesktopShell: true }));
const { save, open, writeFile, readFile, stat } = vi.hoisted(() => ({
  save: vi.fn(),
  open: vi.fn(),
  writeFile: vi.fn(),
  readFile: vi.fn(),
  stat: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({ save, open }));
vi.mock("@tauri-apps/plugin-fs", () => ({ writeFile, readFile, stat }));

beforeEach(() => {
  save.mockReset();
  open.mockReset();
  writeFile.mockReset();
  readFile.mockReset();
  stat.mockReset();
});

describe("saveTextFile on the desktop", () => {
  it("hands every filter to the native dialog and writes the picked path unchanged", async () => {
    // The fs scope only allows the picked path itself, so no extension may be added.
    save.mockResolvedValue("C:\\out\\job");
    expect(await saveTextFile("^XA^XZ", { filename: "label.zpl", filters: ZPL_SAVE_FILTERS })).toBe(true);
    expect(save).toHaveBeenCalledWith({
      defaultPath: "label.zpl",
      filters: [{ name: "ZPL", extensions: ["zpl"] }, { name: "PRN", extensions: ["prn"] }],
    });
    expect(writeFile).toHaveBeenCalledWith("C:\\out\\job", new TextEncoder().encode("^XA^XZ"));
  });

  it("reports a cancelled dialog as nothing written", async () => {
    save.mockResolvedValue(null);
    expect(await saveTextFile("x", { filename: "label.zpl", filters: [ZPL_FILTER] })).toBe(false);
    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe("pickFileBytes with a size limit", () => {
  const filter: FileFilter = {
    name: "Excel",
    extensions: ["xlsx"],
    mimeType: "application/vnd.ms-excel",
  };

  it("checks the selected file size before reading its contents", async () => {
    open.mockResolvedValue("/data/large.xlsx");
    stat.mockResolvedValue({ size: 10 * 1024 * 1024 + 1 });
    await expect(pickFileBytes(filter, 10 * 1024 * 1024)).rejects.toThrow(
      "File exceeds the 10 MB limit.",
    );
    expect(readFile).not.toHaveBeenCalled();
  });

  it("reads a selected file that is within the configured limit", async () => {
    const bytes = new Uint8Array([1, 2]);
    open.mockResolvedValue("/data/small.xlsx");
    stat.mockResolvedValue({ size: 2 });
    readFile.mockResolvedValue(bytes);
    await expect(pickFileBytes(filter, 10 * 1024 * 1024)).resolves.toEqual({
      name: "small.xlsx",
      bytes,
    });
    expect(readFile).toHaveBeenCalledWith("/data/small.xlsx");
  });
});

describe("acceptAttr", () => {
  it("lists the extensions and each mime type once", () => {
    expect(acceptAttr(DESIGN_FILTER)).toBe(".json,application/json");
    expect(acceptAttr(...ZPL_SAVE_FILTERS)).toBe(".zpl,.prn,text/plain");
  });
});
