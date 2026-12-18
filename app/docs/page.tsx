// Docs page. Phase 1 adds <UploadBox /> and <DocList />.
export default function DocsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Your docs</h1>
      <div className="rounded-lg bg-surface p-6 text-center text-muted">
        No docs yet. Uploading arrives in the next phase.
      </div>
    </section>
  );
}
