import "server-only";
import type { ParsedPage } from "@/lib/parse";

// ~4 characters per token (DESIGN.md): ~800 tokens per chunk, ~100 tokens overlap.
export const CHUNK_CHARS = 3200;
export const OVERLAP_CHARS = 400;

export type Chunk = {
  chunkIndex: number;
  page: number | null;
  content: string;
};

// Preferred places to end a chunk, best first.
const BREAKS = ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " "];

/** Finds the best place to cut text before `end`, but not before `min`. Returns the cut index. */
function findBreak(text: string, min: number, end: number): number {
  for (const sep of BREAKS) {
    const at = text.lastIndexOf(sep, end - sep.length);
    if (at >= min) return at + sep.length;
  }
  return end; // no good break: hard cut
}

/** Moves forward to the start of the next word so a chunk doesn't begin mid-word. */
function nextWordStart(text: string, from: number, limit: number): number {
  if (from === 0 || /\s/.test(text[from - 1])) return from;
  const space = text.slice(from, limit).search(/\s/);
  return space === -1 ? from : from + space + 1;
}

function splitPage(text: string, size: number, overlap: number): string[] {
  const parts: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      end = findBreak(text, start + Math.floor(size / 2), end);
    }

    const part = text.slice(start, end).trim();
    if (part) parts.push(part);
    if (end >= text.length) break;

    const next = nextWordStart(text, Math.max(end - overlap, start + 1), end);
    start = next > start ? next : end;
  }
  return parts;
}

/**
 * Splits parsed pages into overlapping chunks. A chunk never spans two pages,
 * so every chunk has an exact page for citations (null for DOCX/TXT).
 */
export function chunkText(
  pages: ParsedPage[],
  options: { size?: number; overlap?: number } = {},
): Chunk[] {
  const size = options.size ?? CHUNK_CHARS;
  const overlap = Math.min(options.overlap ?? OVERLAP_CHARS, Math.floor(size / 2));

  const chunks: Chunk[] = [];
  for (const { page, text } of pages) {
    for (const content of splitPage(text, size, overlap)) {
      chunks.push({ chunkIndex: chunks.length, page, content });
    }
  }
  return chunks;
}
