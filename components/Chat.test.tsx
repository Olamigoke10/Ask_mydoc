import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Doc, Source } from "@/lib/types";
import Chat from "./Chat";

vi.mock("@/lib/supabaseBrowser", () => ({ getBrowserSupabase: vi.fn() }));

const readyDoc: Doc = {
  id: "d1",
  name: "Guide.pdf",
  fileType: "pdf",
  pageCount: 3,
  status: "ready",
  error: null,
  createdAt: "2026-12-19T10:00:00Z",
};

const source: Source = { id: 1, docId: "d1", docName: "Guide.pdf", page: 2, content: "Refunds take 30 days from delivery." };

function textStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function mockFetch(docs: Doc[], askResponse?: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === "/api/docs") return Response.json({ docs });
    if (url === "/api/ask" && askResponse) return askResponse();
    throw new Error(`Unexpected fetch ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Chat", () => {
  beforeEach(() => {
    vi.stubGlobal("crypto", { randomUUID: (() => { let n = 0; return () => `id-${++n}`; })() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the empty state when no doc is ready", async () => {
    mockFetch([{ ...readyDoc, status: "processing" }]);
    render(<Chat />);
    expect(await screen.findByRole("heading", { name: "Upload a doc to get started" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Docs" })).toHaveAttribute("href", "/docs");
  });

  it("streams an answer with citations and opens the source", async () => {
    const fetchMock = mockFetch([readyDoc], () =>
      new Response(textStream([`${JSON.stringify({ sources: [source] })}\nRefunds take `, "30 days [1]."]), {
        headers: { "Content-Type": "text/plain" },
      }),
    );
    const user = userEvent.setup();
    render(<Chat />);

    await user.type(await screen.findByLabelText("Ask a question"), "How long do refunds take?{Enter}");

    expect(await screen.findByText("Refunds take 30 days", { exact: false })).toBeInTheDocument();
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ question: "How long do refunds take?" });
    expect(screen.getByText("How long do refunds take?")).toBeInTheDocument();

    await user.click(await screen.findByTestId("citation-1"));
    const panel = screen.getByRole("dialog");
    expect(within(panel).getByText("Refunds take 30 days from delivery.")).toBeInTheDocument();
    expect(within(panel).getByText("Page 2")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the server's error and removes the empty answer", async () => {
    mockFetch([readyDoc], () =>
      Response.json({ error: "You've hit the question limit for this hour. Please try again later." }, { status: 429 }),
    );
    const user = userEvent.setup();
    render(<Chat />);

    await user.type(await screen.findByLabelText("Ask a question"), "Anything?{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("question limit");
    expect(screen.queryByText("Searching your docs...")).not.toBeInTheDocument();
  });

  it("searches only the doc picked in the filter", async () => {
    const otherDoc: Doc = { ...readyDoc, id: "d2", name: "Policies.docx", fileType: "docx", pageCount: null };
    const fetchMock = mockFetch([readyDoc, otherDoc, { ...readyDoc, id: "d3", name: "Pending.pdf", status: "processing" }], () =>
      new Response(textStream([`${JSON.stringify({ sources: [] })}\nI couldn't find that in your docs.`])),
    );
    const user = userEvent.setup();
    render(<Chat />);

    const filter = await screen.findByLabelText("Search in");
    // Only ready docs are offered.
    expect(within(filter).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "All docs (2)",
      "Guide.pdf",
      "Policies.docx",
    ]);

    await user.selectOptions(filter, "Policies.docx");
    await user.type(screen.getByLabelText("Ask a question"), "Is there a dress code?{Enter}");

    expect(await screen.findByText("I couldn't find that in your docs.")).toBeInTheDocument();
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      question: "Is there a dress code?",
      docId: "d2",
    });
    expect(screen.queryByText("Sources")).not.toBeInTheDocument();
  });

  it("doesn't send an empty question", async () => {
    const fetchMock = mockFetch([readyDoc]);
    const user = userEvent.setup();
    render(<Chat />);

    await user.type(await screen.findByLabelText("Ask a question"), "   {Enter}");

    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1); // only /api/docs
  });
});
