// Shared types for client and server.

export type DocStatus = "processing" | "ready" | "failed";

export type Doc = {
  id: string;
  name: string;
  fileType: "pdf" | "docx" | "txt";
  pageCount: number | null;
  status: DocStatus;
  error: string | null; // plain-sentence reason when status is "failed"
  createdAt: string;
};

export type Source = {
  id: number; // the n in [n] citations
  docId: string;
  docName: string;
  page: number | null; // null for DOCX/TXT
  content: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};
