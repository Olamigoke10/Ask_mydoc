"use client";

import { useCallback, useEffect, useState } from "react";
import DocList from "@/components/DocList";
import UploadBox from "@/components/UploadBox";
import { deleteDoc, getDocs } from "@/lib/api";
import type { Doc } from "@/lib/types";

const POLL_MS = 3000;

async function fetchDocs(): Promise<Doc[] | Error> {
  try {
    return await getDocs();
  } catch (err) {
    return err instanceof Error ? err : new Error("We couldn't load your docs. Please try again.");
  }
}

/** Owns the doc list state for the Docs page: loads, polls while processing, refreshes after upload/delete. */
export default function DocsView() {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyResult = useCallback((result: Doc[] | Error) => {
    if (result instanceof Error) {
      setError(result.message || "We couldn't load your docs. Please try again.");
    } else {
      setDocs(result);
      setError(null);
    }
  }, []);

  const load = useCallback(async () => applyResult(await fetchDocs()), [applyResult]);

  useEffect(() => {
    let cancelled = false;
    void fetchDocs().then((result) => {
      if (!cancelled) applyResult(result);
    });
    return () => {
      cancelled = true;
    };
  }, [applyResult]);

  const isProcessing = docs?.some((doc) => doc.status === "processing") ?? false;
  useEffect(() => {
    if (!isProcessing) return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [isProcessing, load]);

  async function handleDelete(id: string) {
    await deleteDoc(id);
    setDocs((current) => current?.filter((doc) => doc.id !== id) ?? null);
  }

  return (
    <div className="flex flex-col gap-6">
      <UploadBox onUploaded={() => void load()} />

      {error && docs === null ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-lg bg-surface p-6 text-center">
          <p className="text-danger">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      ) : docs === null ? (
        <p aria-busy="true" className="rounded-lg bg-surface p-6 text-center text-muted">
          Loading your docs...
        </p>
      ) : (
        <DocList docs={docs} onDelete={handleDelete} />
      )}
    </div>
  );
}
