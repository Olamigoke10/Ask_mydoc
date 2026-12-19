// Client-safe citation helpers, shared by the chat UI and the server.

/** The exact reply when the docs don't contain the answer (DESIGN.md). */
export const NOT_FOUND_REPLY = "I couldn't find that in your docs.";

export type AnswerPart = { type: "text"; text: string } | { type: "cite"; id: number };

// Matches [1], [12] and grouped citations like [1, 2].
const CITATION_RE = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

/**
 * Splits an answer into text and citation parts. Only ids in `validIds` become citations;
 * anything else (like "[2024]" or an id the model made up) stays as plain text.
 */
export function parseCitations(text: string, validIds: ReadonlySet<number>): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let last = 0;

  for (const match of text.matchAll(CITATION_RE)) {
    const ids = match[1].split(",").map((n) => Number(n.trim()));
    if (!ids.every((id) => validIds.has(id))) continue;

    if (match.index > last) parts.push({ type: "text", text: text.slice(last, match.index) });
    for (const id of ids) parts.push({ type: "cite", id });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
  return parts;
}

/** Ids cited in the answer, in first-seen order, without duplicates. */
export function citedIds(text: string, validIds: ReadonlySet<number>): number[] {
  const seen = new Set<number>();
  for (const part of parseCitations(text, validIds)) {
    if (part.type === "cite") seen.add(part.id);
  }
  return [...seen];
}

export function isNotFoundReply(text: string): boolean {
  return text.trim() === NOT_FOUND_REPLY;
}
