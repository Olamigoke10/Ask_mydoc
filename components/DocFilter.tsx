"use client";

import { useId } from "react";
import type { Doc } from "@/lib/types";

type Props = {
  docs: Doc[]; // ready docs only
  value: string | null; // null = all docs
  onChange: (docId: string | null) => void;
  disabled?: boolean;
};

/** Picks which docs the chat searches: all of them, or one. */
export default function DocFilter({ docs, value, onChange, disabled = false }: Props) {
  const id = useId();

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="shrink-0 text-muted">
        Search in
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        disabled={disabled}
        className="min-w-0 flex-1 truncate rounded-md border border-muted/40 bg-bg px-2 py-1.5 sm:flex-none"
      >
        <option value="">All docs ({docs.length})</option>
        {docs.map((doc) => (
          <option key={doc.id} value={doc.id}>
            {doc.name}
          </option>
        ))}
      </select>
    </div>
  );
}
