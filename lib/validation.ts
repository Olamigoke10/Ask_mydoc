// Client-safe: used by UploadBox in the browser and by the API routes on the server.

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export const FILE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;

export type FileType = keyof typeof FILE_TYPES;

export type FileCheck = { ok: true; fileType: FileType } | { ok: false; error: string };

function isFileType(ext: string): ext is FileType {
  return ext in FILE_TYPES;
}

/** Checks the file name (extension) and size. Content is checked again when the file is parsed. */
export function checkFile(file: { name: string; size: number }): FileCheck {
  const dot = file.name.lastIndexOf(".");
  const ext = dot === -1 ? "" : file.name.slice(dot + 1).toLowerCase();

  if (!isFileType(ext)) {
    return { ok: false, error: "Only PDF, DOCX and TXT files are supported." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "This file is empty." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: "Files must be 10MB or smaller." };
  }
  return { ok: true, fileType: ext };
}

/** Makes a file name safe to use in a storage path. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/_+/g, "_");
  return cleaned.slice(-100) || "file";
}
