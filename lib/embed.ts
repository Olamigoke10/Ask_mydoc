import "server-only";

// Voyage embeddings over REST (DESIGN.md). Docs: https://docs.voyageai.com/reference/embeddings-api
const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";
export const EMBEDDING_MODEL = "voyage-4";
export const EMBEDDING_DIMENSION = 1024; // must match chunks.embedding vector(1024)
const BATCH_SIZE = 128; // Voyage allows up to 1,000 inputs per request
const MAX_ATTEMPTS = 4;

type InputType = "document" | "query";

type VoyageResponse = {
  data: { embedding: number[]; index: number }[];
  usage: { total_tokens: number };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function requireKey(): string {
  const key = process.env.VOYAGE_API_KEY;
  if (!key) throw new Error("Missing environment variable VOYAGE_API_KEY.");
  return key;
}

async function callVoyage(input: string[], inputType: InputType): Promise<number[][]> {
  const apiKey = requireKey();

  for (let attempt = 1; ; attempt++) {
    const res = await fetch(VOYAGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        input,
        model: EMBEDDING_MODEL,
        input_type: inputType,
        output_dimension: EMBEDDING_DIMENSION,
      }),
    });

    if (res.ok) {
      const body = (await res.json()) as VoyageResponse;
      if (body.data.length !== input.length) {
        throw new Error(`Voyage returned ${body.data.length} embeddings for ${input.length} inputs`);
      }
      return [...body.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
    }

    // Retry rate limits and server errors with exponential backoff.
    const retryable = res.status === 429 || res.status >= 500;
    const detail = await res.text().catch(() => "");
    if (!retryable || attempt >= MAX_ATTEMPTS) {
      throw new Error(`Voyage request failed (${res.status}): ${detail.slice(0, 300)}`);
    }
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
  }
}

/** Embeds chunk texts in batches. Returns one vector per input, in order. */
export async function embedChunks(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    vectors.push(...(await callVoyage(texts.slice(i, i + BATCH_SIZE), "document")));
  }
  return vectors;
}

/** Embeds a user question for search. */
export async function embedQuery(text: string): Promise<number[]> {
  const [vector] = await callVoyage([text], "query");
  return vector;
}
