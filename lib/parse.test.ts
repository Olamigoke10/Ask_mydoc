// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hasText, parseFile, ParseError } from "./parse";

function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(join(process.cwd(), "tests/fixtures", name)));
}

describe("parseFile", () => {
  it("extracts PDF text per page", async () => {
    const doc = await parseFile(fixture("sample.pdf"), "pdf");
    expect(doc.pageCount).toBe(2);
    expect(doc.pages).toEqual([
      { page: 1, text: "The refund window is 30 days." },
      { page: 2, text: "Support is open Monday to Friday." },
    ]);
  });

  it("extracts DOCX text with no page numbers", async () => {
    const doc = await parseFile(fixture("sample.docx"), "docx");
    expect(doc.pageCount).toBeNull();
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0].page).toBeNull();
    expect(doc.pages[0].text).toContain("Our office is in Lagos.");
    expect(doc.pages[0].text).toContain("We ship worldwide.");
  });

  it("reads TXT and tidies whitespace", async () => {
    const doc = await parseFile(fixture("sample.txt"), "txt");
    expect(doc.pages).toEqual([{ page: null, text: "The warranty lasts two years.\n\nReturns need a receipt." }]);
  });

  it("rejects a file that isn't really a PDF", async () => {
    await expect(parseFile(fixture("sample.txt"), "pdf")).rejects.toThrow(ParseError);
  });

  it("rejects a file that isn't really a DOCX", async () => {
    await expect(parseFile(fixture("sample.pdf"), "docx")).rejects.toThrow("This file isn't a valid DOCX.");
  });

  it("reports when there is no text", async () => {
    const doc = await parseFile(new TextEncoder().encode("   \n\n  "), "txt");
    expect(hasText(doc)).toBe(false);
  });
});
