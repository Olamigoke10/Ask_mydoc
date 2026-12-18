"use client";

import { useState } from "react";
import type { Doc, DocStatus } from "@/lib/types";

const STATUS_STYLE: Record<DocStatus, string> = {
  processing: "bg-surface text-muted",
  ready: "bg-surface text-accent",
  failed: "bg-surface text-danger",
};

const STATUS_LABEL: Record<DocStatus, string> = {
  processing: "Processing",
  ready: "Ready",
  failed: "Failed",
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

type Props = {
  docs: Doc[];
  onDelete: (id: string) => Promise<void>;
};

export default function DocList({ docs, onDelete }: Props) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(doc: Doc) {
    if (!window.confirm(`Delete "${doc.name}"? This can't be undone.`)) return;
    setError(null);
    setDeletingId(doc.id);
    try {
      await onDelete(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't delete that doc. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  if (docs.length === 0) {
    return (
      <p className="rounded-lg bg-surface p-6 text-center text-muted">
        No docs yet. Upload a PDF, DOCX or TXT file to get started.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <ul className="flex flex-col divide-y divide-surface rounded-lg border border-surface">
        {docs.map((doc) => (
          <li key={doc.id} data-testid={`doc-${doc.id}`} className="flex items-start gap-3 p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="truncate font-medium" title={doc.name}>
                {doc.name}
              </p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span className="uppercase">{doc.fileType}</span>
                {doc.pageCount !== null && (
                  <span>
                    {doc.pageCount} {doc.pageCount === 1 ? "page" : "pages"}
                  </span>
                )}
                <time dateTime={doc.createdAt}>{dateFormat.format(new Date(doc.createdAt))}</time>
                <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLE[doc.status]}`}>
                  {STATUS_LABEL[doc.status]}
                </span>
              </p>
              {doc.status === "failed" && doc.error && <p className="text-xs text-danger">{doc.error}</p>}
            </div>
            <button
              type="button"
              onClick={() => void handleDelete(doc)}
              disabled={deletingId === doc.id}
              aria-label={`Delete ${doc.name}`}
              className="shrink-0 rounded-md px-2 py-1 text-sm text-danger hover:bg-surface disabled:opacity-50"
            >
              {deletingId === doc.id ? "Deleting..." : "Delete"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
