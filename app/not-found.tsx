import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-muted">That page doesn&apos;t exist.</p>
      <Link href="/" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90">
        Back to chat
      </Link>
    </section>
  );
}
