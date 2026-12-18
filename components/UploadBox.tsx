"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { uploadDoc, type UploadStage } from "@/lib/api";
import { checkFile } from "@/lib/validation";

const STAGE_LABEL: Record<UploadStage, string> = {
  starting: "Preparing",
  uploading: "Uploading",
  processing: "Starting processing for",
};

type Props = {
  onUploaded: () => void;
};

export default function UploadBox({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<UploadStage | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isBusy = stage !== null;

  async function handleFile(file: File | undefined) {
    if (!file || isBusy) return;
    setError(null);

    const check = checkFile(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setFileName(file.name);
    try {
      await uploadDoc(file, setStage);
      onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Please try again.");
    } finally {
      setStage(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
          isDragging ? "border-accent bg-surface" : "border-muted/40"
        }`}
      >
        <p className="text-sm text-muted">Drag a file here, or</p>
        <label
          htmlFor={inputId}
          className={`cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${
            isBusy ? "pointer-events-none opacity-60" : ""
          }`}
        >
          Choose a file
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".pdf,.docx,.txt"
            className="sr-only"
            disabled={isBusy}
            data-testid="upload-input"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </label>
        <p className="text-xs text-muted">PDF, DOCX or TXT, up to 10MB</p>
      </div>

      <div aria-live="polite" className="min-h-5 text-sm">
        {stage && (
          <p className="text-muted">
            {STAGE_LABEL[stage]} {fileName}...
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
