-- Cosine similarity search over chunks of ready docs.
-- Pass filter_doc_id to search one doc only (Phase 4 doc filter).
create or replace function match_chunks(
  query_embedding vector(1024),
  match_count int default 5,
  filter_doc_id uuid default null
)
returns table (
  id uuid,
  document_id uuid,
  doc_name text,
  chunk_index int,
  content text,
  page int,
  similarity float
)
language sql
stable
as $$
  select
    c.id,
    c.document_id,
    d.name as doc_name,
    c.chunk_index,
    c.content,
    c.page,
    1 - (c.embedding <=> query_embedding) as similarity
  from chunks c
  join documents d on d.id = c.document_id
  where d.status = 'ready'
    and (filter_doc_id is null or c.document_id = filter_doc_id)
  order by c.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 20);
$$;

-- Server (service role) only. Not callable with the public anon key.
revoke execute on function match_chunks(vector, int, uuid) from public, anon, authenticated;
