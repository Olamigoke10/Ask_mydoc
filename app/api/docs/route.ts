import { connection } from "next/server";
import { listDocs } from "@/lib/documents";
import { errorResponse } from "@/lib/http";

export async function GET() {
  await connection(); // always fresh: never prerender the doc list
  try {
    const docs = await listDocs();
    return Response.json({ docs });
  } catch (err) {
    console.error("GET /api/docs failed", err);
    return errorResponse("We couldn't load your docs. Please try again.", 500);
  }
}
