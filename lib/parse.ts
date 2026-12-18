import "server-only";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import type { FileType } from "@/lib/validation";

export type ParsedPage = {
  page: number | null; // 1-based for PDF, null for DOCX/TXT
  text: string;
};

export type ParsedDoc = {
  pages: ParsedPage[];
  pageCount: number | null;
};

/** Thrown when a file can't be read. The message is safe to show to the user. */
export class ParseError extends Error {}

function startsWith(data: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, i) => data[i] === byte);
}

function clean(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function parsePdf(data: Uint8Array): Promise<ParsedDoc> {
  if (!startsWith(data, [0x25, 0x50, 0x44, 0x46])) {
    // "%PDF"
    throw new ParseError("This file isn't a valid PDF.");
  }
  const { totalPages, text } = await extractText(data, { mergePages: false });
  return {
    pages: text.map((pageText, i) => ({ page: i + 1, text: clean(pageText) })),
    pageCount: totalPages,
  };
}

async function parseDocx(data: Uint8Array): Promise<ParsedDoc> {
  if (!startsWith(data, [0x50, 0x4b])) {
    // "PK" (DOCX is a zip file)
    throw new ParseError("This file isn't a valid DOCX.");
  }
  const result = await mammoth.extractRawText({ buffer: Buffer.from(data) });
  return { pages: [{ page: null, text: clean(result.value) }], pageCount: null };
}

function parseTxt(data: Uint8Array): ParsedDoc {
  const text = new TextDecoder("utf-8").decode(data);
  return { pages: [{ page: null, text: clean(text) }], pageCount: null };
}

/** Extracts text from a file. PDF keeps one entry per page; DOCX and TXT are a single entry. */
export async function parseFile(data: Uint8Array, fileType: FileType): Promise<ParsedDoc> {
  switch (fileType) {
    case "pdf":
      return parsePdf(data);
    case "docx":
      return parseDocx(data);
    case "txt":
      return parseTxt(data);
  }
}

export function hasText(doc: ParsedDoc): boolean {
  return doc.pages.some((p) => p.text.length > 0);
}
