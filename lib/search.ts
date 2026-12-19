import "server-only";
import { embedQuery } from "@/lib/embed";
import { getSupabase } from "@/lib/supabase";

export const DEFAULT_MATCH_COUNT = 5;

export type SearchResult = {
  chunkId: string;
  docId: string;
  docName: string;
  chunkIndex: number;
  page: number | null;
  content: string;
  similarity: number;
};

type MatchRow = {
  id: string;
  document_id: string;
  doc_name: string;
  chunk_index: number;
  content: string;
  page: number | null;
  similarity: number;
};

/** Embeds the query and returns the closest chunks from ready docs (optionally one doc only). */
export async function searchChunks(
  query: string,
  options: { docId?: string; count?: number } = {},
): Promise<SearchResult[]> {
  const embedding = await embedQuery(query);

  const { data, error } = await getSupabase().rpc("match_chunks", {
    query_embedding: embedding,
    match_count: options.count ?? DEFAULT_MATCH_COUNT,
    filter_doc_id: options.docId ?? null,
  });
  if (error) throw new Error(`match_chunks failed: ${error.message}`);

  // No generated DB types in this project, so the row shape comes from the SQL function.
  const rows = (data ?? []) as MatchRow[];
  return rows.map((row) => ({
    chunkId: row.id,
    docId: row.document_id,
    docName: row.doc_name,
    chunkIndex: row.chunk_index,
    page: row.page,
    content: row.content,
    similarity: row.similarity,
  }));
}
