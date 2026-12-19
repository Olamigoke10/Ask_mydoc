import { describe, expect, it, vi } from "vitest";
import { readAnswerStream } from "./api";
import type { Source } from "./types";

vi.mock("@/lib/supabaseBrowser", () => ({ getBrowserSupabase: vi.fn() }));

const source: Source = { id: 1, docId: "d1", docName: "Guide.pdf", page: 2, content: "Refunds take 30 days." };

function streamOf(chunks: (string | Uint8Array)[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
      controller.close();
    },
  });
}

async function collect(chunks: (string | Uint8Array)[]) {
  const sources: Source[][] = [];
  let text = "";
  await readAnswerStream(streamOf(chunks), {
    onSources: (s) => sources.push(s),
    onText: (t) => (text += t),
  });
  return { sources, text };
}

describe("readAnswerStream", () => {
  it("reads the sources line, then the answer text", async () => {
    const header = JSON.stringify({ sources: [source] });
    const result = await collect([`${header}\nRefunds take `, "30 days [1]."]);
    expect(result.sources).toEqual([[source]]);
    expect(result.text).toBe("Refunds take 30 days [1].");
  });

  it("handles a sources line split across chunks", async () => {
    const header = JSON.stringify({ sources: [source] });
    const result = await collect([header.slice(0, 10), header.slice(10), "\n", "Answer"]);
    expect(result.sources).toEqual([[source]]);
    expect(result.text).toBe("Answer");
  });

  it("keeps multi-byte characters intact across chunk boundaries", async () => {
    const bytes = new TextEncoder().encode('{"sources":[]}\nCafé');
    const result = await collect([bytes.slice(0, bytes.length - 1), bytes.slice(bytes.length - 1)]);
    expect(result.text).toBe("Café");
  });

  it("throws if the stream ends before the sources line", async () => {
    await expect(collect(['{"sources":'])).rejects.toThrow("Something went wrong");
  });
});
