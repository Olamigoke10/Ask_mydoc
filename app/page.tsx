import Link from "next/link";

// Chat page. Phase 3 replaces the empty state with <Chat /> when there are ready docs.
export default function ChatPage() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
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
