# Ask My Docs

Upload PDF, DOCX or TXT files and ask questions about them. Answers come **only** from your documents, and every answer cites the exact passage and page it came from. If the answer isn't in your docs, it says so instead of guessing.

![Ask My Docs: an answer with numbered citation chips and a list of sources](docs/screenshot.png)

<sub>Screenshot uses sample data.</sub>

## Features

- Upload PDF, DOCX and TXT files up to 10MB, by drag and drop or a file picker
- Answers stream in as they're written, with clickable `[1]` citation chips
- Click a citation to see the source passage, doc name and page in a side panel
- Search all your docs, or narrow the chat to one doc
- Clear statuses (processing, ready, failed with a reason), and delete docs at any time
- Says "I couldn't find that in your docs." rather than making things up
- Per-IP rate limits so a public demo can't run up the API bill
- Works on phones, and with the keyboard

## How it works

```
Upload   browser ──signed URL──▶ Supabase Storage
         server: extract text (per page) → chunk (~800 tokens) → embed (Voyage) → pgvector

Ask      question → embed → top 5 chunks (cosine similarity) → Claude → streamed answer + sources
```

1. **Upload.** The browser uploads the file straight to Supabase Storage using a signed URL, so large files don't pass through the serverless function. The server then extracts the text in the background, keeping PDF page numbers, splits it into overlapping chunks that never cross a page, and stores Voyage embeddings in Postgres with pgvector.
2. **Ask.** The question is embedded and the five closest chunks are retrieved. Claude gets them as numbered context blocks with a strict prompt: answer only from the context, cite every claim, or reply "I couldn't find that in your docs." The API streams the sources first, then the answer, so the UI can turn `[n]` into links as the text arrives.

Design decisions and trade-offs are in [DESIGN.md](DESIGN.md). The build plan is in [PLAN.md](PLAN.md).

## Stack

Next.js 16 (App Router, TypeScript strict) · Tailwind CSS 4 · Supabase (Postgres + pgvector, Storage) · Claude Opus 5.5 via the Anthropic SDK · Voyage AI `voyage-4` embeddings · Vitest + Testing Library · Playwright · Vercel

## Run it locally

Requires Node.js 24 or later, and accounts for Supabase, Anthropic and Voyage AI.

1. **Install**
   ```bash
   npm install
   ```
2. **Set up Supabase.** Create a project. In the SQL editor, run each file in [`supabase/migrations/`](supabase/migrations/) in order, oldest first. They create the tables (with row-level security on), a private `documents` storage bucket, the rate-limit function and the `match_chunks` search function.
3. **Add your keys**
   ```bash
   cp .env.example .env.local
   ```
   | Variable | Where to find it |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | [Claude Console](https://platform.claude.com) → API keys |
   | `VOYAGE_API_KEY` | [Voyage AI dashboard](https://dash.voyageai.com). Adding a payment method raises the rate limits a lot; the first 200M tokens are still free. |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Same page. Server only; never expose it. |
4. **Start**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000, upload a doc on the Docs page, wait for "Ready", then ask a question.

To check retrieval on its own in development, open `http://localhost:3000/api/dev/search?q=your+question`. Add `&docId=<id>` to search one doc. This route returns 404 in production.

## Deploy to Vercel

1. Import the GitHub repo at [vercel.com/new](https://vercel.com/new). The framework (Next.js) is detected automatically.
2. Before the first deploy, add the five variables from `.env.local` under **Environment Variables**.
3. Deploy. The app uses Node.js 24 (set in `package.json`), and background processing runs with `after()`, which Vercel supports out of the box.

## Tests

| Command | What it runs |
| --- | --- |
| `npm run test:unit` | Vitest: validation, parsing (real PDF/DOCX/TXT fixtures), chunking, embedding client, citation parsing, stream reading, and the upload and chat components |
| `npm run test:e2e` | Playwright on desktop and a 375px phone: navigation, the chat flow with a mocked API, and a full happy path (upload → ready → ask → citation → source) that runs against the real services when `.env.local` has keys, and skips otherwise |

First Playwright run: `npx playwright install chromium`.

Also: `npm run lint` and `npm run build`.

## Project layout

```
app/            pages (Chat, Docs) and API routes (upload, docs, ask)
components/     UI: UploadBox, DocList, Chat, ChatMessage, Citation, SourcesPanel, DocFilter
lib/            server: parse, chunk, embed, search, claude, rateLimit, process
                shared: types, validation, citations, api (client fetch helpers)
supabase/       SQL migrations
tests/          Playwright tests and sample files
```

## Limitations

- No user accounts: everyone using one deployment shares the same docs. Fine for a demo; Supabase Auth is the next step.
- Scanned PDFs (images of pages) have no text to extract, so they're marked as failed.
- Each question is answered on its own; follow-up questions don't see earlier messages.
