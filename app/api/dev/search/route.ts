import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { isUuid } from "@/lib/documents";
import { errorResponse } from "@/lib/http";
import { searchChunks } from "@/lib/search";

/**
 * Development only: try retrieval before the chat exists.
 * GET /api/dev/search?q=your+question[&docId=<uuid>]
 * Returns 404 in production.
 */
export async function GET(request: NextRequest) {
  await connection();
  if (process.env.NODE_ENV === "production") {
    return errorResponse("Not found.", 404);
  }

  const query = request.nextUrl.searchParams.get("q")?.trim();
  const docId = request.nextUrl.searchParams.get("docId") ?? undefined;
  if (!query) return errorResponse("Add a question with ?q=", 400);
  if (docId !== undefined && !isUuid(docId)) return errorResponse("docId must be a doc id.", 400);

  try {
    const results = await searchChunks(query, { docId });
    return Response.json({ query, results });
  } catch (err) {
    console.error("GET /api/dev/search failed", err);
    return errorResponse("Search failed. Check the server log for details.", 500);
  }
}
