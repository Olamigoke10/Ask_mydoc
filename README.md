# Ask My Docs

Upload PDF, DOCX or TXT files and ask questions about them. Answers come only from your documents, with citations to the doc and page.

> Work in progress. See `PLAN.md` for status.

## Stack

Next.js (App Router, TypeScript) · Tailwind CSS · Supabase (Postgres + pgvector, Storage) · Claude (answers) · Voyage AI (embeddings) · Vercel

## How it works

1. **Upload:** the browser sends the file straight to Supabase Storage. The server then extracts the text, splits it into chunks, embeds them with Voyage and stores them in pgvector.
2. **Ask:** your question is embedded, the 5 closest chunks are retrieved, and Claude answers using only those chunks, citing each claim like `[1]`.

More detail in `DESIGN.md`.

## Setup

Requires Node.js 24 or later.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a Supabase project. In the SQL editor, run each file in `supabase/migrations/` in order (oldest first). They create the tables, turn on row-level security, create a private `documents` storage bucket and add the rate-limit function.
3. Copy the env file and fill it in:
   ```bash
   cp .env.example .env.local
   ```
   The Supabase URL and keys are under Project Settings -> API. For Voyage, adding a payment method raises the rate limits a lot; the first 200M tokens are still free.
4. Run the app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

## Trying search in development

After uploading a doc, open `http://localhost:3000/api/dev/search?q=your+question` to see the top 5 matching chunks with their similarity scores. Add `&docId=<id>` to search one doc. This route returns 404 in production.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run test:unit` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright). First run: `npx playwright install chromium` |
