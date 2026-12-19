// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { embedChunks, embedQuery } from "./embed";

function voyageOk(inputs: string[]) {
  // Return items out of order to check that results are sorted by index.
  const data = inputs.map((_, index) => ({ embedding: [index], index })).reverse();
  return new Response(JSON.stringify({ data, usage: { total_tokens: 1 } }), { status: 200 });
}

describe("embed", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("VOYAGE_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { input: string[] };
      return voyageOk(body.input);
    });
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("sends documents with the right model, input type and dimension", async () => {
    await embedChunks(["a", "b"]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.voyageai.com/v1/embeddings");
    expect(JSON.parse(String(init?.body))).toEqual({
      input: ["a", "b"],
      model: "voyage-4",
      input_type: "document",
      output_dimension: 1024,
    });
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-key");
  });

  it("batches large inputs and keeps the order", async () => {
    const texts = Array.from({ length: 300 }, (_, i) => `t${i}`);
    const vectors = await embedChunks(texts);
    expect(fetchMock).toHaveBeenCalledTimes(3); // 128 + 128 + 44
    expect(vectors).toHaveLength(300);
    expect(vectors[0]).toEqual([0]);
    expect(vectors[129]).toEqual([1]); // second item of the second batch
  });

  it("embeds queries with input_type query", async () => {
    await embedQuery("what is the refund window?");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).input_type).toBe("query");
  });

  it("retries after a 429", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValueOnce(new Response("rate limited", { status: 429 }));

    const promise = embedQuery("hi");
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toEqual([0]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 400", async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"detail":"bad input"}', { status: 400 }));
    await expect(embedQuery("hi")).rejects.toThrow("Voyage request failed (400)");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails clearly without an API key", async () => {
    vi.stubEnv("VOYAGE_API_KEY", "");
    await expect(embedQuery("hi")).rejects.toThrow("VOYAGE_API_KEY");
  });
});
