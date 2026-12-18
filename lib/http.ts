import "server-only";

/** JSON error response with a plain sentence for the user. Log details separately. */
export function errorResponse(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

/** Parses a JSON request body, returning null if it isn't a JSON object. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
