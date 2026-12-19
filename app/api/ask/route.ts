import { answerQuestion, describeClaudeError } from "@/lib/claude";
import { NOT_FOUND_REPLY } from "@/lib/citations";
import { isUuid } from "@/lib/documents";
import { errorResponse, readJsonObject } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { searchChunks } from "@/lib/search";
import type { Source } from "@/lib/types";

export const maxDuration = 60;

const MAX_QUESTION_CHARS = 2000;

/**
 * Body: { question: string, docId?: string }
 * Response (text/plain, streamed): first line is JSON {"sources": Source[]}, then the answer text.
 * Errors before streaming starts return JSON { error } with a non-200 status.
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const docId = body?.docId ?? undefined;

  if (!question) return errorResponse("Please type a question.", 400);
  if (question.length > MAX_QUESTION_CHARS) {
    return errorResponse(`Questions can be up to ${MAX_QUESTION_CHARS} characters.`, 400);
  }
  if (docId !== undefined && !isUuid(docId)) return errorResponse("That doc doesn't exist.", 400);

  let sources: Source[];
  try {
    const allowed = await checkRateLimit(getClientIp(request), "ask");
    if (!allowed) {
      return errorResponse("You've hit the question limit for this hour. Please try again later.", 429);
    }

    const results = await searchChunks(question, { docId });
    sources = results.map((r, i) => ({
      id: i + 1,
      docId: r.docId,
      docName: r.docName,
      page: r.page,
      content: r.content,
    }));
  } catch (err) {
    console.error("POST /api/ask failed before streaming", err);
    return errorResponse("We couldn't search your docs. Please try again.", 500);
  }

  const encoder = new TextEncoder();
  const abort = new AbortController();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(`${JSON.stringify({ sources })}\n`));

      if (sources.length === 0) {
        // Nothing to answer from: skip the model call.
        controller.enqueue(encoder.encode(NOT_FOUND_REPLY));
        controller.close();
        return;
      }

      try {
        for await (const text of answerQuestion(question, sources, abort.signal)) {
          controller.enqueue(encoder.encode(text));
        }
      } catch (err) {
        if (abort.signal.aborted) return; // client went away
        console.error("POST /api/ask failed while streaming", err);
        controller.enqueue(encoder.encode(`\n\n${describeClaudeError(err)}`));
      }
      controller.close();
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
