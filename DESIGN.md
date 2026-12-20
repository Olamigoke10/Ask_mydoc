# DESIGN.md — Ask My Docs

## 1. Goal
User uploads docs → asks a question → gets a short, accurate answer with clickable citations to the exact chunk and page it came from.

Out of scope for v1: user accounts, sharing, multiple workspaces, images/OCR, spreadsheets.

## 2. How it works

```
UPLOAD
browser validates file (type, 10MB)
  → POST /api/upload-url        server validates again, creates `documents` row (processing),
                                returns a signed Storage upload URL
  → browser PUTs file straight to Supabase Storage   (avoids Vercel's ~4.5MB body limit)
  → POST /api/upload {docId}    server responds at once, then in after():
       download file → extract text (keep page numbers) → chunk (~800 tokens, ~100 overlap)
       → embed (Voyage, batched) → save to pgvector → status ready | failed
  → DocList polls while any doc is processing

ASK
question (+ optional docId) → rate limit check → embed (Voyage, input_type=query)
         → top 5 chunks by cosine similarity → Claude (system prompt + chunks + question)
         → stream: sources line, then answer text
```

### Stream format (`/api/ask`)
Plain text response (`text/plain; charset=utf-8`):
1. First line: JSON `{"sources": Source[]}` followed by `\n`.
2. Everything after that is the answer text, streamed as Claude writes it.

On failure before streaming starts, the route returns a non-200 JSON `{ "error": "<plain sentence>" }`.

### Embeddings
Voyage `voyage-4`, 1024 dimensions, REST `POST https://api.voyageai.com/v1/embeddings` via `fetch` (no SDK). `input_type: "document"` for chunks, `"query"` for questions. Max 1,000 inputs per request; we batch 128 at a time.

Retries on 429 and 5xx with exponential backoff (4 attempts). Free accounts get 200M free tokens on `voyage-4`; adding a payment method raises rate limits to 2,000 RPM / 8M TPM and the free tokens still apply.

### Token counting
No tokenizer dependency. Approximate 1 token ≈ 4 characters (~3,200 chars per chunk, ~400 overlap).

### Chunking
`chunkText` splits each page separately, so a chunk never spans two pages and its citation page is exact. Cuts prefer paragraph, then line, then sentence, then word boundaries (never before half the chunk size), and chunks never start mid-word. Re-processing a doc replaces its chunks.

## 3. Data model

```sql
create extension if not exists vector;

create table documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  file_type text not null,          -- pdf | docx | txt
  page_count int,
  status text not null default 'processing', -- processing | ready | failed
  error text,                       -- plain-sentence reason when failed
  created_at timestamptz default now()
);

create table chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  chunk_index int not null,
  content text not null,
  page int,
  embedding vector(1024)            -- match the Voyage model's dimension
);

create index on chunks using hnsw (embedding vector_cosine_ops);

-- simple per-IP rate limit (no extra service)
create table rate_limits (
  ip text not null,
  action text not null,             -- ask | upload
  window_start timestamptz not null,
  count int not null default 0,
  primary key (ip, action, window_start)
);

-- RLS on, no policies: only the service role (server) can read/write
alter table documents enable row level security;
alter table chunks enable row level security;
alter table rate_limits enable row level security;
```

The full migrations (with checks and indexes) are in `supabase/migrations/`, including `increment_rate_limit(ip, action, limit)`, an atomic per-hour counter callable only by the service role.

Plus `match_chunks(query_embedding vector(1024), match_count int default 5, filter_doc_id uuid default null)`: cosine search over `ready` docs (max 20 results), limited to one doc when `filter_doc_id` is set. Service role only.

Storage: private bucket `documents`, path `<docId>/<filename>`.

## 4. Folder structure

```
app/
  layout.tsx  globals.css
  page.tsx                 -- chat page
  docs/page.tsx            -- upload + doc list
  error.tsx                -- app-wide error boundary
  api/docs/route.ts        -- GET list
  api/docs/[id]/route.ts   -- DELETE (file + rows)
  api/upload-url/route.ts  -- validate, create row, return signed upload URL
  api/upload/route.ts      -- start processing in after()
  api/ask/route.ts         -- stream answer
  api/dev/search/route.ts  -- dev only: GET ?q=...&docId=... returns top chunks (404 in production)
components/
  Nav.tsx  DocsView.tsx  UploadBox.tsx  DocList.tsx  Chat.tsx  ChatMessage.tsx  Citation.tsx
  SourcesPanel.tsx  DocFilter.tsx
lib/
  server (import "server-only"):
    env.ts  supabase.ts  documents.ts  http.ts  parse.ts  process.ts  rateLimit.ts
    chunk.ts  embed.ts  search.ts  claude.ts
  client-safe:
    api.ts                 -- fetch helpers: getDocs, uploadDoc, deleteDoc, sendQuestion (+ readAnswerStream)
    citations.ts           -- parseCitations, citedIds, NOT_FOUND_REPLY
    types.ts               -- shared types
    validation.ts          -- allowed types + size, used by client and server
    supabaseBrowser.ts     -- anon-key client, only for uploadToSignedUrl
supabase/migrations/
tests/                     -- Playwright e2e (navigation, mocked chat, real happy path), fixtures/ (sample PDF/DOCX/TXT), stubs/
docs/screenshot.png        -- README screenshot (sample data)
```

## 5. Prompt to Claude

System prompt (lives in `lib/claude.ts`):

> You answer questions using ONLY the context below. Each context block has an id, doc name and page. If the answer isn't in the context, reply exactly: "I couldn't find that in your docs." Keep answers short and plain. After each claim, cite like [1], [2] using the block ids. Don't make anything up.

The UI turns `[1]` into a clickable chip that opens the source chunk.

Citation rule: every answer that states anything from the docs has at least one citation. The only exception is the exact not-found reply.

### Answer settings (`lib/claude.ts`)
- Model `claude-opus-5-5`, streamed via the Anthropic SDK, `effort: "medium"` (thinking is always on for this model; effort sets its depth).
- Server-side refusal fallback on (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`): if a safety classifier declines, the API retries on a suitable model in the same call. If the whole chain still refuses, the stream ends with "Sorry, I can't answer that question."
- Context blocks go in the user message as `<context id="n" doc="..." page="...">`. The system prompt is fixed (no per-request data), and tells the model to treat doc text as reference, never instructions.
- Each question is answered on its own (no chat history sent), so every answer is grounded in fresh retrieval for that question.
- If search returns no chunks, the route skips the model call and streams the not-found reply.

### Showing citations
- Inline `[n]` (and `[1, 2]`) become chips only when `n` is a real source id; anything else stays text.
- Under each answer, a Sources row lists the cited sources. If the model forgot to cite, it lists all retrieved sources, so an answer is never shown without sources. The not-found reply shows none.

## 6. UI
- Two screens: **Docs** (upload, list, delete, status badge) and **Chat**.
- Clean and minimal: white/neutral background, one accent colour, readable type.
- Chat: streaming answer, citation chips under each answer, a "sources" panel that slides in on click.
- Mobile-friendly.
- Empty state on chat: "Upload a doc to get started" with a link to Docs.
- Doc filter on chat ("Search in"): All docs, or one ready doc. Passed to `/api/ask` as `docId`, which `match_chunks` uses as `filter_doc_id`.
- DOCX/TXT have no pages: citations show the doc name only when `page` is null.

## 7. Env vars

```
ANTHROPIC_API_KEY=
VOYAGE_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

The anon key is only used by the browser to PUT to a signed upload URL. Tables have RLS on with no policies, so it can't read data.

## 7b. Dependencies
- Runtime: `@anthropic-ai/sdk`, `@supabase/supabase-js`, `server-only`, `unpdf` (PDF text per page), `mammoth` (DOCX text)
- Dev: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `@vitejs/plugin-react`, `@playwright/test`
- Keep the dependency list small; new packages need a clear reason.

## 8. Risks / decisions
- **Big PDFs are slow to embed**: process in batches and show status as `processing` until done.
- **Scanned PDFs have no text**: detect empty extraction and mark them `failed` with a clear message.
- **Cost**: cap uploads at 10MB and retrieve only the top 5 chunks.
- **No auth in v1**: anyone with the URL can use it. Fine for a demo; add Supabase Auth later.
- **API cost abuse**: per-IP rate limit in Postgres: 20 questions and 10 uploads per IP per hour.
- **Vercel limits**: request bodies ~4.5MB, so files go straight to Storage via signed URL. Processing runs in `after()` with `maxDuration = 60` on the upload route.
