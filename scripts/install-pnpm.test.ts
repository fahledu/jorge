import { describe, expect, it } from "vitest";
import { assertPnpmVersion, pnpmVersionFrom } from "./install-pnpm.ts";

describe("pnpmVersionFrom", () => {
  it("reads the exact version, with or without the sha512 suffix", () => {
    expect(pnpmVersionFrom("pnpm@10.34.9")).toBe("10.34.9");
    expect(pnpmVersionFrom("pnpm@10.34.9+sha512.abc123")).toBe("10.34.9");
  });

  it.each(["pnpm@^10.0.0", "pnpm@latest", "pnpm@10", "npm@10.1.0", "", undefined])(
    "rejects %s",
    (value) => {
      expect(() => pnpmVersionFrom(value)).toThrow(/packageManager/);
    },
  );
});

describe("assertPnpmVersion", () => {
  it("fails when the installed pnpm differs or is missing", () => {
    expect(() => assertPnpmVersion("10.34.9", "10.34.9")).not.toThrow();
    expect(() => assertPnpmVersion("10.34.9", "10.33.0")).toThrow(/10\.33\.0/);
    expect(() => assertPnpmVersion("10.34.9", null)).toThrow(/inexistente/);
  });
});
