# PLAN.md — Ask My Docs

Built one phase at a time. Each phase ends with manual test steps. Boxes are ticked as tasks are done.

## Phase 0 — Setup
- [x] `git init`
- [x] Create Next.js + TS + Tailwind app
- [x] Add ESLint, strict TS
- [x] Add `.env.example`, `.gitignore` covers `.env.local`
- [x] Supabase client in `lib/supabase.ts` (server-only)
- [x] SQL migration from DESIGN.md in `supabase/migrations/` (tables, RLS, rate_limits)
- [x] Basic layout + nav (Docs / Chat), colour variables
- [x] Vitest + Playwright set up (`test:unit`, `test:e2e`)

**Test:** app runs, both pages load, migration runs in Supabase, `npm run test:unit` passes.

## Phase 1 — Upload + parse
- [x] Upload box (drag/drop + click), PDF/DOCX/TXT, max 10MB (shared `lib/validation.ts`)
- [x] `/api/upload-url`: validate, create `documents` row, return signed upload URL
- [x] Browser uploads straight to Supabase Storage (private bucket `documents`)
- [x] Extract text with page numbers (PDF), plain text for DOCX/TXT
- [x] Doc list with name, type, status, date (polls while processing)
- [x] Interim: doc was marked `ready` after text extraction (Phase 2 moved this to after embedding)
- [x] Delete doc (file + rows)
- [x] Upload rate limit (10/hour/IP)
- [x] Unit tests: upload validation, text extraction (PDF/DOCX/TXT fixtures)

**Test:** upload one of each type (including one over 4.5MB), see them listed, delete one.

## Phase 2 — Chunk + embed
- [x] `chunkText` (~800 tokens, ~100 overlap, keep page)
- [x] `embedChunks` with Voyage, batched
- [x] Extend `processDocument` (already runs parse in `after()`): chunk → embed → save chunks, then set `ready` / `failed`
- [x] `match_chunks(query_embedding, match_count, filter_doc_id)` SQL function + `searchChunks` helper
- [x] Unit tests: `chunkText`, `embedChunks` / `embedQuery` (mocked fetch)
- [x] Dev-only `GET /api/dev/search?q=...` to try retrieval (404 in production)

**Test:** upload a doc, check the `chunks` table fills up, open `/api/dev/search?q=...` and get relevant chunks back.

## Phase 3 — Ask
- [x] `/api/ask`: rate limit → embed question → top 5 chunks → Claude → stream (sources line + text, see DESIGN.md)
- [x] System prompt from DESIGN.md; model picked from current Anthropic docs
- [x] Chat UI with streaming messages
- [x] Citation chips `[1]` → open source chunk + page (doc name only when no page)
- [x] Unit tests: citation parsing, stream reading, `ChatMessage`, `Chat` with mocked stream, prompt building
- [x] Mocked-API Playwright test: ask → streamed answer → citation → sources panel (desktop + 375px)

**Test:**
1. A question the doc answers → correct, with citations
2. A question it doesn't answer → "I couldn't find that in your docs."
3. A question that spans two sections → pulls both

## Phase 4 — Polish
- [x] Loading, empty, error states everywhere (plus a not-found page)
- [x] Mobile layout check (every view screenshotted at 375px)
- [x] Filter chat to one doc or all docs
- [x] Playwright happy path (upload TXT → ready → ask → citation → source); runs with real keys, skips without
- [x] README: what it is, screenshot, how it works (short), setup steps
- [ ] Deploy to Vercel, env vars set (steps in README; needs your Vercel account)

**Test:** full flow on the live URL from a phone.

## Later (not now)
- Supabase Auth, per-user docs
- OCR for scanned PDFs
- Chat history saved
- Rerank step for better retrieval
