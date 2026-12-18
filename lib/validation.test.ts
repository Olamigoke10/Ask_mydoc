import { describe, expect, it } from "vitest";
import { checkFile, MAX_FILE_BYTES, safeFileName } from "./validation";

describe("checkFile", () => {
  it.each([
    ["report.pdf", "pdf"],
    ["Notes.DOCX", "docx"],
    ["readme.txt", "txt"],
  ])("accepts %s", (name, fileType) => {
    expect(checkFile({ name, size: 1000 })).toEqual({ ok: true, fileType });
  });

  it.each(["image.png", "sheet.xlsx", "noextension", "archive.pdf.zip"])("rejects %s", (name) => {
    expect(checkFile({ name, size: 1000 })).toEqual({
      ok: false,
      error: "Only PDF, DOCX and TXT files are supported.",
    });
  });

  it("accepts exactly 10MB", () => {
    expect(checkFile({ name: "a.pdf", size: MAX_FILE_BYTES }).ok).toBe(true);
  });

  it("rejects files over 10MB", () => {
    expect(checkFile({ name: "a.pdf", size: MAX_FILE_BYTES + 1 })).toEqual({
      ok: false,
      error: "Files must be 10MB or smaller.",
    });
  });

  it("rejects empty files", () => {
    expect(checkFile({ name: "a.txt", size: 0 })).toEqual({ ok: false, error: "This file is empty." });
  });
});

describe("safeFileName", () => {
  it("replaces unsafe characters", () => {
    expect(safeFileName("my report (final)/v2.pdf")).toBe("my_report_final_v2.pdf");
  });

  it("falls back when nothing is left", () => {
    expect(safeFileName("")).toBe("file");
  });
});
