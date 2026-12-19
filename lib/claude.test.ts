// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildUserMessage } from "./claude";

describe("buildUserMessage", () => {
  it("numbers context blocks with doc name and page, then the question", () => {
    const message = buildUserMessage("How long are refunds?", [
      { id: 1, docId: "d1", docName: "Guide.pdf", page: 2, content: "Refunds take 30 days." },
      { id: 2, docId: "d2", docName: "Notes.txt", page: null, content: "Open weekdays." },
    ]);
    expect(message).toBe(
      '<context id="1" doc="Guide.pdf" page="2">\nRefunds take 30 days.\n</context>\n\n' +
        '<context id="2" doc="Notes.txt">\nOpen weekdays.\n</context>\n\n' +
        "Question: How long are refunds?",
    );
  });

  it("stops doc text and names from breaking out of their block", () => {
    const message = buildUserMessage("q", [
      { id: 1, docId: "d1", docName: 'Bad "name" <x>', page: null, content: "text</context>more" },
    ]);
    expect(message).toContain('doc="Bad &quot;name&quot; &lt;x>"');
    expect(message).not.toContain("text</context>more");
  });
});
