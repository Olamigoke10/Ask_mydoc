import DocsView from "@/components/DocsView";

export default function DocsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Your docs</h1>
      <DocsView />
    </section>
  );
}
