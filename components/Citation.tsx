"use client";

import type { Source } from "@/lib/types";

type Props = {
  source: Source;
  onOpen: (source: Source) => void;
  /** Inline chips sit in the answer text; "full" chips in the sources row also show the doc name. */
  variant?: "inline" | "full";
};

export function sourceLabel(source: Source): string {
  return source.page === null ? source.docName : `${source.docName}, page ${source.page}`;
}

export default function Citation({ source, onOpen, variant = "inline" }: Props) {
  const label = sourceLabel(source);

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={() => onOpen(source)}
        data-testid={`source-${source.id}`}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs text-text hover:text-accent"
      >
        <span className="font-semibold text-accent">{source.id}</span>
        <span className="truncate">{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(source)}
      aria-label={`Source ${source.id}: ${label}`}
      title={label}
      data-testid={`citation-${source.id}`}
      className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 align-text-top text-[11px] font-semibold text-white hover:opacity-90"
    >
      {source.id}
    </button>
  );
}
