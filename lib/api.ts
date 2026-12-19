// Client fetch helpers. Never import server files here.
import { getBrowserSupabase } from "@/lib/supabaseBrowser";
import type { Doc, Source } from "@/lib/types";
import { checkFile, FILE_TYPES } from "@/lib/validation";

const DOCUMENTS_BUCKET = "documents";
const FALLBACK_ERROR = "Something went wrong. Please try again.";

async function readError(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
      return body.error;
    }
  } catch {
    // not JSON
  }
  return FALLBACK_ERROR;
}

async function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function getDocs(): Promise<Doc[]> {
  const res = await fetch("/api/docs", { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  const body = (await res.json()) as { docs: Doc[] };
  return body.docs;
}

export async function deleteDoc(id: string): Promise<void> {
  const res = await fetch(`/api/docs/${id}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(await readError(res));
}

export type UploadStage = "starting" | "uploading" | "processing";

/**
 * Upload flow: get a signed URL → upload straight to Supabase Storage → start processing.
 * Throws an Error with a user-facing message on failure.
 */
export async function uploadDoc(file: File, onStage?: (stage: UploadStage) => void): Promise<string> {
  const check = checkFile(file);
  if (!check.ok) throw new Error(check.error);

  onStage?.("starting");
  const urlRes = await postJson("/api/upload-url", { name: file.name, size: file.size });
  if (!urlRes.ok) throw new Error(await readError(urlRes));
  const { docId, path, token } = (await urlRes.json()) as { docId: string; path: string; token: string };

  onStage?.("uploading");
  try {
    const { error } = await getBrowserSupabase()
      .storage.from(DOCUMENTS_BUCKET)
      .uploadToSignedUrl(path, token, file, { contentType: FILE_TYPES[check.fileType] });
    if (error) throw error;
  } catch (err) {
    console.error("Upload to storage failed", err);
    await deleteDoc(docId).catch(() => undefined); // remove the half-created doc
    throw new Error("The upload failed. Please check your connection and try again.");
  }

  onStage?.("processing");
  const processRes = await postJson("/api/upload", { docId });
  if (!processRes.ok) throw new Error(await readError(processRes));
  return docId;
}

export type AnswerHandlers = {
  onSources: (sources: Source[]) => void;
  onText: (text: string) => void;
};

/**
 * Reads the /api/ask stream: the first line is JSON {"sources": [...]}, the rest is answer text.
 * Exported for tests.
 */
export async function readAnswerStream(body: ReadableStream<Uint8Array>, handlers: AnswerHandlers): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder(); // stream mode keeps multi-byte characters split across chunks intact
  let header = "";
  let gotSources = false;

  for (;;) {
    const { done, value: bytes } = await reader.read();
    if (done) break;
    const value = decoder.decode(bytes, { stream: true });
    if (!value) continue;
    if (gotSources) {
      handlers.onText(value);
      continue;
    }

    header += value;
    const newline = header.indexOf("\n");
    if (newline === -1) continue;

    const parsed = JSON.parse(header.slice(0, newline)) as { sources: Source[] };
    handlers.onSources(parsed.sources);
    gotSources = true;
    const rest = header.slice(newline + 1);
    if (rest) handlers.onText(rest);
  }

  if (!gotSources) throw new Error(FALLBACK_ERROR);
}

/** Asks a question about the docs (or one doc). Streams sources, then the answer text, to the handlers. */
export async function sendQuestion(
  question: string,
  handlers: AnswerHandlers,
  options: { docId?: string; signal?: AbortSignal } = {},
): Promise<void> {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, docId: options.docId }),
    signal: options.signal,
  });
  if (!res.ok || !res.body) throw new Error(await readError(res));
  await readAnswerStream(res.body, handlers);
}
