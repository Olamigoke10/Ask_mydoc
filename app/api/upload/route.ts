import { after } from "next/server";
import { getDocRow, isUuid } from "@/lib/documents";
import { errorResponse, readJsonObject } from "@/lib/http";
import { processDocument } from "@/lib/process";

// Processing runs in after(), which lives as long as this route's maxDuration.
export const maxDuration = 60;

/**
 * Step 2 of an upload, called once the browser has put the file in Storage.
 * Responds right away and processes the file in the background.
 * Body: { docId: string } → 202
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const docId = body?.docId;
  if (!isUuid(docId)) {
    return errorResponse("That doc doesn't exist.", 404);
  }

  try {
    const row = await getDocRow(docId);
    if (!row) return errorResponse("That doc doesn't exist.", 404);
    if (row.status !== "processing") {
      // Already processed (or failed): don't run it twice.
      return errorResponse("This doc has already been processed.", 409);
    }

    after(() => processDocument(docId));
    return Response.json({ ok: true }, { status: 202 });
  } catch (err) {
    console.error("POST /api/upload failed", err);
    return errorResponse("We couldn't process that upload. Please try again.", 500);
  }
}
