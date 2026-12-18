import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Nav from "./Nav";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

describe("Nav", () => {
  it("marks Chat as the current page on /", () => {
    pathname.current = "/";
    render(<Nav />);
    expect(screen.getByRole("link", { name: "Chat" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Docs" })).not.toHaveAttribute("aria-current");
  });

  it("marks Docs as the current page on /docs", () => {
    pathname.current = "/docs";
    render(<Nav />);
    expect(screen.getByRole("link", { name: "Docs" })).toHaveAttribute("aria-current", "page");
  });
});
