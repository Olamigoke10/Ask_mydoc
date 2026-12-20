// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { requireEnv } from "./env";

describe("requireEnv", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns the value when set", () => {
    vi.stubEnv("SOME_KEY", "abc");
    expect(requireEnv("SOME_KEY")).toBe("abc");
  });

  it("explains how to fix a missing variable locally and when deployed", () => {
    vi.stubEnv("SOME_KEY", "");
    expect(() => requireEnv("SOME_KEY")).toThrow(/Missing environment variable SOME_KEY\..*\.env\.local.*Vercel.*redeploy/);
  });
});
