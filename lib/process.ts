import "server-only";
import { chunkText } from "@/lib/chunk";
import { getDocRow, replaceChunks, updateDocRow } from "@/lib/documents";
import { embedChunks } from "@/lib/embed";
import { hasText, parseFile, ParseError } from "@/lib/parse";
import { DOCUMENTS_BUCKET, getSupabase } from "@/lib/supabase";

const NO_TEXT_MESSAGE =
  "We couldn't find any text in this file. Scanned PDFs (images of pages) aren't supported yet.";
const GENERIC_MESSAGE = "We couldn't process this file. Please try uploading it again.";

/**
 * Runs after upload (inside after()):
 * download → extract text → chunk → embed → save chunks → mark ready (or failed with a reason).
 */
export async function processDocument(docId: string): Promise<void> {
  try {
    const row = await getDocRow(docId);
    if (!row) {
      console.error(`processDocument: doc ${docId} not found`);
      return;
    }

    const { data: blob, error } = await getSupabase().storage.from(DOCUMENTS_BUCKET).download(row.file_path);
    if (error) throw new Error(`download failed for ${row.file_path}: ${error.message}`);

    const parsed = await parseFile(new Uint8Array(await blob.arrayBuffer()), row.file_type);
    if (!hasText(parsed)) {
      await updateDocRow(docId, { status: "failed", error: NO_TEXT_MESSAGE, page_count: parsed.pageCount });
      return;
    }

    const chunks = chunkText(parsed.pages);
    const embeddings = await embedChunks(chunks.map((c) => c.content));
    await replaceChunks(
      docId,
      chunks.map((c, i) => ({ ...c, embedding: embeddings[i] })),
    );

    await updateDocRow(docId, { status: "ready", error: null, page_count: parsed.pageCount });
  } catch (err) {
    console.error(`processDocument: doc ${docId} failed`, err);
    const message = err instanceof ParseError ? err.message : GENERIC_MESSAGE;
    try {
      await updateDocRow(docId, { status: "failed", error: message });
    } catch (updateErr) {
      console.error(`processDocument: could not mark doc ${docId} as failed`, updateErr);
    }
  }
}
