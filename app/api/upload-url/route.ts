import { createDocRow, updateDocRow } from "@/lib/documents";
import { errorResponse, readJsonObject } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { DOCUMENTS_BUCKET, getSupabase } from "@/lib/supabase";
import { checkFile, safeFileName } from "@/lib/validation";

/**
 * Step 1 of an upload: validate, create the documents row, and return a signed URL
 * the browser uses to upload the file straight to Supabase Storage.
 * Body: { name: string, size: number } → { docId, path, token }
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const name = body?.name;
  const size = body?.size;
  if (typeof name !== "string" || typeof size !== "number" || name.length === 0 || name.length > 255) {
    return errorResponse("Please choose a file to upload.", 400);
  }

  const check = checkFile({ name, size });
  if (!check.ok) return errorResponse(check.error, 400);

  try {
    const allowed = await checkRateLimit(getClientIp(request), "upload");
    if (!allowed) {
      return errorResponse("You've hit the upload limit for this hour. Please try again later.", 429);
    }

    const docId = crypto.randomUUID();
    const path = `${docId}/${safeFileName(name)}`;
    await createDocRow({ id: docId, name, filePath: path, fileType: check.fileType });

    const { data, error } = await getSupabase().storage.from(DOCUMENTS_BUCKET).createSignedUploadUrl(path);
    if (error) {
      await updateDocRow(docId, { status: "failed", error: "Upload couldn't start. Please try again." });
      throw new Error(`createSignedUploadUrl failed: ${error.message}`);
    }

    return Response.json({ docId, path: data.path, token: data.token });
  } catch (err) {
    console.error("POST /api/upload-url failed", err);
    return errorResponse("We couldn't start the upload. Please try again.", 500);
  }
}
