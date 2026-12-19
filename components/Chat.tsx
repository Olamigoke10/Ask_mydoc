"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import ChatMessage from "@/components/ChatMessage";
import DocFilter from "@/components/DocFilter";
import SourcesPanel from "@/components/SourcesPanel";
import { getDocs, sendQuestion } from "@/lib/api";
import type { Doc, Message, Source } from "@/lib/types";

const MAX_QUESTION_CHARS = 2000;

type DocsState = "loading" | "ready" | "empty" | "error";

function newId(): string {
  return crypto.randomUUID();
}

/** Owns the conversation: checks there are ready docs, sends questions, renders streamed answers. */
export default function Chat() {
  const [docsState, setDocsState] = useState<DocsState>("loading");
  const [readyDocs, setReadyDocs] = useState<Doc[]>([]);
  const [filterDocId, setFilterDocId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openSource, setOpenSource] = useState<Source | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const checkDocs = useCallback(async (): Promise<{ state: DocsState; ready: Doc[] }> => {
    try {
      const ready = (await getDocs()).filter((doc) => doc.status === "ready");
      return { state: ready.length > 0 ? "ready" : "empty", ready };
    } catch {
      return { state: "error", ready: [] };
    }
  }, []);

  const applyDocs = useCallback((result: { state: DocsState; ready: Doc[] }) => {
    setReadyDocs(result.ready);
    setDocsState(result.state);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void checkDocs().then((result) => {
      if (!cancelled) applyDocs(result);
    });
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [checkDocs, applyDocs]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages]);

  const updateMessage = useCallback((id: string, update: (m: Message) => Message) => {
    setMessages((current) => current.map((m) => (m.id === id ? update(m) : m)));
  }, []);

  async function ask(question: string) {
    const userMessage: Message = { id: newId(), role: "user", content: question };
    const answerId = newId();
    setMessages((current) => [...current, userMessage, { id: answerId, role: "assistant", content: "" }]);
    setInput("");
    setError(null);
    setStreamingId(answerId);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await sendQuestion(
        question,
        {
          onSources: (sources) => updateMessage(answerId, (m) => ({ ...m, sources })),
          onText: (text) => updateMessage(answerId, (m) => ({ ...m, content: m.content + text })),
        },
        { docId: filterDocId ?? undefined, signal: controller.signal },
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      // Drop the empty answer bubble and show the error instead.
      setMessages((current) => current.filter((m) => m.id !== answerId || m.content !== ""));
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setStreamingId(null);
    }
  }

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || streamingId) return;
    void ask(question);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSubmit();
    }
  }

  if (docsState === "loading") {
    return (
      <p aria-busy="true" className="m-auto text-muted">
        Loading...
      </p>
    );
  }

  if (docsState === "error") {
    return (
      <section role="alert" className="m-auto flex flex-col items-center gap-3 text-center">
        <p className="text-danger">We couldn&apos;t check your docs. Please try again.</p>
        <button
          type="button"
          onClick={() => {
            setDocsState("loading");
            void checkDocs().then(applyDocs);
          }}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Try again
        </button>
      </section>
    );
  }

  if (docsState === "empty") {
    return (
      <section className="m-auto flex flex-col items-center gap-3 text-center">
        <h1 className="text-xl font-semibold">Upload a doc to get started</h1>
        <p className="text-muted">Ask questions and get answers from your own documents, with citations.</p>
        <Link
          href="/docs"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Go to Docs
        </Link>
      </section>
    );
  }

  return (
    <section className="flex flex-1 flex-col gap-4">
      <h1 className="sr-only">Chat</h1>
      <DocFilter
        docs={readyDocs}
        value={filterDocId}
        onChange={setFilterDocId}
        disabled={streamingId !== null}
      />

      <div aria-live="polite" className="flex flex-1 flex-col gap-4">
        {messages.length === 0 ? (
          <p className="m-auto text-center text-muted">
            Ask a question about your docs. Answers cite the exact passage they came from.
          </p>
        ) : (
          messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              isStreaming={message.id === streamingId}
              onOpenSource={setOpenSource}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="sticky bottom-0 flex items-end gap-2 bg-bg pb-2 pt-1">
        <label htmlFor="question" className="sr-only">
          Ask a question
        </label>
        <textarea
          id="question"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={MAX_QUESTION_CHARS}
          placeholder="Ask a question about your docs"
          className="max-h-40 min-h-11 flex-1 resize-y rounded-lg border border-muted/40 bg-bg px-3 py-2.5 focus-visible:border-accent"
        />
        <button
          type="submit"
          disabled={!input.trim() || streamingId !== null}
          className="h-11 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {streamingId ? "Answering..." : "Ask"}
        </button>
      </form>

      <SourcesPanel source={openSource} onClose={() => setOpenSource(null)} />
    </section>
  );
}
