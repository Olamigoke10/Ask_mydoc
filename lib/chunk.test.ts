import { describe, expect, it } from "vitest";
import { chunkText, CHUNK_CHARS } from "./chunk";

const sentence = (i: number) => `Sentence number ${i} talks about something useful.`;
const longText = (count: number) => Array.from({ length: count }, (_, i) => sentence(i)).join(" ");

describe("chunkText", () => {
  it("keeps a short page as one chunk with its page number", () => {
    expect(chunkText([{ page: 3, text: "Short page." }])).toEqual([
      { chunkIndex: 0, page: 3, content: "Short page." },
    ]);
  });

  it("never lets a chunk span two pages", () => {
    const chunks = chunkText([
      { page: 1, text: "Page one text." },
      { page: 2, text: "Page two text." },
    ]);
    expect(chunks.map((c) => [c.page, c.content])).toEqual([
      [1, "Page one text."],
      [2, "Page two text."],
    ]);
  });

  it("splits long text into chunks no bigger than the limit", () => {
    const chunks = chunkText([{ page: null, text: longText(300) }]);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(CHUNK_CHARS);
      expect(chunk.page).toBeNull();
    }
    expect(chunks.map((c) => c.chunkIndex)).toEqual(chunks.map((_, i) => i));
  });

  it("ends chunks at sentence boundaries when it can", () => {
    const chunks = chunkText([{ page: null, text: longText(300) }]);
    for (const chunk of chunks.slice(0, -1)) {
      expect(chunk.content.endsWith(".")).toBe(true);
    }
  });

  it("overlaps neighbouring chunks", () => {
    const chunks = chunkText([{ page: null, text: longText(300) }]);
    const tailOfFirst = chunks[0].content.slice(-100);
    expect(chunks[1].content).toContain(tailOfFirst.slice(tailOfFirst.indexOf(" ") + 1));
  });

  it("covers all of the text", () => {
    const text = longText(300);
    const chunks = chunkText([{ page: null, text }]);
    for (let i = 0; i < 300; i += 37) {
      expect(chunks.some((c) => c.content.includes(sentence(i)))).toBe(true);
    }
  });

  it("does not start chunks mid-word", () => {
    const chunks = chunkText([{ page: null, text: longText(300) }]);
    for (const chunk of chunks) {
      expect(chunk.content).toMatch(/^(Sentence|number|\d+|talks|about|something|useful)/);
    }
  });

  it("hard-cuts text with no spaces instead of looping forever", () => {
    const chunks = chunkText([{ page: null, text: "x".repeat(10_000) }], { size: 1000, overlap: 100 });
    expect(chunks.length).toBeGreaterThan(9);
    expect(chunks.every((c) => c.content.length <= 1000)).toBe(true);
  });

  it("skips empty pages", () => {
    expect(chunkText([{ page: 1, text: "" }, { page: 2, text: "Hi." }])).toEqual([
      { chunkIndex: 0, page: 2, content: "Hi." },
    ]);
  });
});
