"use client";

import { useEffect, useId, useRef } from "react";
import type { Source } from "@/lib/types";

type Props = {
  source: Source | null;
  onClose: () => void;
};

/** Slide-in panel showing the chunk a citation points to. */
export default function SourcesPanel({ source, onClose }: Props) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!source) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus(); // return focus to the chip that opened the panel
    };
  }, [source, onClose]);

  if (!source) return null;

  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-text/20" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="sources-panel"
        className="animate-slide-in relative flex h-full w-full max-w-md flex-col bg-bg shadow-xl"
      >
        <header className="flex items-start gap-3 border-b border-surface p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-accent">Source {source.id}</p>
            <h2 id={titleId} className="break-words font-semibold">
              {source.docName}
            </h2>
            {source.page !== null && <p className="text-sm text-muted">Page {source.page}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-muted hover:bg-surface hover:text-text"
          >
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{source.content}</p>
        </div>
      </aside>
    </div>
  );
}
