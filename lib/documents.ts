import "server-only";
import { DOCUMENTS_BUCKET, getSupabase } from "@/lib/supabase";
import type { Doc } from "@/lib/types";

type DocumentRow = {
  id: string;
  name: string;
  file_path: string;
  file_type: Doc["fileType"];
  page_count: number | null;
  status: Doc["status"];
  error: string | null;
  created_at: string;
};

const COLUMNS = "id, name, file_path, file_type, page_count, status, error, created_at";

function toDoc(row: DocumentRow): Doc {
  return {
    id: row.id,
    name: row.name,
    fileType: row.file_type,
    pageCount: row.page_count,
    status: row.status,
    error: row.error,
    createdAt: row.created_at,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export async function listDocs(): Promise<Doc[]> {
  const { data, error } = await getSupabase()
    .from("documents")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .returns<DocumentRow[]>();
  if (error) throw new Error(`listDocs failed: ${error.message}`);
  return data.map(toDoc);
}

export async function getDocRow(id: string): Promise<DocumentRow | null> {
  const { data, error } = await getSupabase()
    .from("documents")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<DocumentRow>();
  if (error) throw new Error(`getDocRow failed: ${error.message}`);
  return data;
}

export async function createDocRow(input: {
  id: string;
  name: string;
  filePath: string;
  fileType: Doc["fileType"];
}): Promise<void> {
  const { error } = await getSupabase().from("documents").insert({
    id: input.id,
    name: input.name,
    file_path: input.filePath,
    file_type: input.fileType,
  });
  if (error) throw new Error(`createDocRow failed: ${error.message}`);
}

export async function updateDocRow(
  id: string,
  fields: Partial<Pick<DocumentRow, "status" | "error" | "page_count">>,
): Promise<void> {
  const { error } = await getSupabase().from("documents").update(fields).eq("id", id);
  if (error) throw new Error(`updateDocRow failed: ${error.message}`);
}

/** Deletes the stored file and the row (chunks go with it via on delete cascade). */
export async function deleteDoc(id: string): Promise<boolean> {
  const row = await getDocRow(id);
  if (!row) return false;

  const supabase = getSupabase();
  const { error: storageError } = await supabase.storage.from(DOCUMENTS_BUCKET).remove([row.file_path]);
  if (storageError) {
    // Don't block the delete on a missing file; log it so it can be cleaned up.
    console.error(`deleteDoc: could not remove file ${row.file_path}`, storageError);
  }

  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) throw new Error(`deleteDoc failed: ${error.message}`);
  return true;
}

const INSERT_BATCH = 200; // rows per insert; each row carries a 1024-number vector

/** Replaces a doc's chunks: deletes any old ones (e.g. from a retry), then inserts the new ones. */
export async function replaceChunks(
  docId: string,
  chunks: { chunkIndex: number; page: number | null; content: string; embedding: number[] }[],
): Promise<void> {
  const supabase = getSupabase();
  const { error: deleteError } = await supabase.from("chunks").delete().eq("document_id", docId);
  if (deleteError) throw new Error(`replaceChunks delete failed: ${deleteError.message}`);

  for (let i = 0; i < chunks.length; i += INSERT_BATCH) {
    const rows = chunks.slice(i, i + INSERT_BATCH).map((c) => ({
      document_id: docId,
      chunk_index: c.chunkIndex,
      page: c.page,
      content: c.content,
      embedding: c.embedding,
    }));
    const { error } = await supabase.from("chunks").insert(rows);
    if (error) throw new Error(`replaceChunks insert failed: ${error.message}`);
  }
}
