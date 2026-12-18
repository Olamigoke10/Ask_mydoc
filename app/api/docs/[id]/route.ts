import type { NextRequest } from "next/server";
import { deleteDoc, isUuid } from "@/lib/documents";
import { errorResponse } from "@/lib/http";

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/docs/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) {
    return errorResponse("That doc doesn't exist.", 404);
  }

  try {
    const deleted = await deleteDoc(id);
    if (!deleted) return errorResponse("That doc doesn't exist.", 404);
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error(`DELETE /api/docs/${id} failed`, err);
    return errorResponse("We couldn't delete that doc. Please try again.", 500);
  }
}
