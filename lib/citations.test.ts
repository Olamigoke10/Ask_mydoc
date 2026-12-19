import { describe, expect, it } from "vitest";
import { citedIds, isNotFoundReply, parseCitations } from "./citations";

const ids = new Set([1, 2, 3]);

describe("parseCitations", () => {
  it("splits text and citations", () => {
    expect(parseCitations("Refunds take 30 days [1]. Support is open weekdays [2].", ids)).toEqual([
      { type: "text", text: "Refunds take 30 days " },
      { type: "cite", id: 1 },
      { type: "text", text: ". Support is open weekdays " },
      { type: "cite", id: 2 },
      { type: "text", text: "." },
    ]);
  });

  it("handles grouped and back-to-back citations", () => {
    expect(parseCitations("Both [1, 3][2]", ids)).toEqual([
      { type: "text", text: "Both " },
      { type: "cite", id: 1 },
      { type: "cite", id: 3 },
      { type: "cite", id: 2 },
    ]);
  });

  it("leaves unknown ids and other brackets as text", () => {
    expect(parseCitations("In [2024] see [9] and [x]", ids)).toEqual([
      { type: "text", text: "In [2024] see [9] and [x]" },
    ]);
  });

  it("leaves a group as text if any id in it is unknown", () => {
    expect(parseCitations("See [1, 9]", ids)).toEqual([{ type: "text", text: "See [1, 9]" }]);
  });

  it("returns no parts for empty text", () => {
    expect(parseCitations("", ids)).toEqual([]);
  });
});

describe("citedIds", () => {
  it("returns unique ids in first-seen order", () => {
    expect(citedIds("a [2] b [1] c [2, 3]", ids)).toEqual([2, 1, 3]);
  });
});

describe("isNotFoundReply", () => {
  it("matches the exact reply, ignoring surrounding whitespace", () => {
    expect(isNotFoundReply("  I couldn't find that in your docs.\n")).toBe(true);
    expect(isNotFoundReply("I couldn't find that in your docs. But maybe...")).toBe(false);
  });
});
