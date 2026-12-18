-- Ask My Docs: initial schema
-- Run in the Supabase SQL editor, or with `supabase db push` if you use the CLI.

create extension if not exists vector;

create table documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  file_type text not null check (file_type in ('pdf', 'docx', 'txt')),
  page_count int,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,                        -- plain-sentence reason when status = 'failed'
  created_at timestamptz not null default now()
);

create table chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  chunk_index int not null,
  content text not null,
  page int,
  embedding vector(1024)             -- Voyage voyage-4 default dimension
);

create index chunks_document_id_idx on chunks (document_id);
create index chunks_embedding_idx on chunks using hnsw (embedding vector_cosine_ops);

-- Simple per-IP rate limit, counted per hourly window.
create table rate_limits (
  ip text not null,
  action text not null check (action in ('ask', 'upload')),
  window_start timestamptz not null,
  count int not null default 0,
  primary key (ip, action, window_start)
);

-- RLS on with no policies: only the service role (server code) can read or write.
alter table documents enable row level security;
alter table chunks enable row level security;
alter table rate_limits enable row level security;

-- Private bucket for uploaded files (10MB, allowed types only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
on conflict (id) do nothing;
