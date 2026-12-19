import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Message, Source } from "@/lib/types";
import ChatMessage from "./ChatMessage";

const sources: Source[] = [
  { id: 1, docId: "d1", docName: "Guide.pdf", page: 2, content: "Refunds take 30 days." },
  { id: 2, docId: "d2", docName: "Notes.txt", page: null, content: "Support is open weekdays." },
];

function answer(content: string): Message {
  return { id: "a1", role: "assistant", content, sources };
}

describe("ChatMessage", () => {
  it("turns [n] into citation chips and opens the source on click", async () => {
    const onOpenSource = vi.fn();
    render(<ChatMessage message={answer("Refunds take 30 days [1].")} onOpenSource={onOpenSource} />);

    const chip = screen.getByTestId("citation-1");
    expect(chip).toHaveAccessibleName("Source 1: Guide.pdf, page 2");
    await userEvent.click(chip);
    expect(onOpenSource).toHaveBeenCalledWith(sources[0]);
  });

  it("leaves unknown citation numbers as plain text", () => {
    render(<ChatMessage message={answer("Founded in [1999].")} onOpenSource={vi.fn()} />);
    expect(screen.getByText("Founded in [1999].")).toBeInTheDocument();
    expect(screen.queryByTestId("citation-1")).not.toBeInTheDocument();
  });

  it("lists only cited sources under the answer, without a page for TXT", () => {
    render(<ChatMessage message={answer("Support is open weekdays [2].")} onOpenSource={vi.fn()} />);
    const listed = within(screen.getByTestId("source-2"));
    expect(listed.getByText("Notes.txt")).toBeInTheDocument();
    expect(screen.queryByTestId("source-1")).not.toBeInTheDocument();
  });

  it("still shows sources when the model forgot to cite", () => {
    render(<ChatMessage message={answer("Refunds take 30 days.")} onOpenSource={vi.fn()} />);
    expect(screen.getByTestId("source-1")).toBeInTheDocument();
    expect(screen.getByTestId("source-2")).toBeInTheDocument();
  });

  it("shows no sources for the not-found reply", () => {
    render(<ChatMessage message={answer("I couldn't find that in your docs.")} onOpenSource={vi.fn()} />);
    expect(screen.queryByText("Sources")).not.toBeInTheDocument();
  });

  it("shows a waiting message while the answer hasn't started", () => {
    render(<ChatMessage message={answer("")} isStreaming onOpenSource={vi.fn()} />);
    expect(screen.getByText("Searching your docs...")).toBeInTheDocument();
  });
});
