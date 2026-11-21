import { expect, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// One theme per block of 10 levels (ADR 0015); the five expansion themes embed their own
// sheet as a second tileset (ADR 0012, plan 1g3).
const BASE = "tileset-tiles";
const EXPECTED: [level: number, theme: string, tilesets: string[]][] = [
  [1, "meadow", [BASE]],
  [10, "meadow", [BASE]],
  [11, "forest", [BASE]],
  [21, "farm", [BASE, "farm"]],
  [31, "desert", [BASE]],
  [41, "cave", [BASE]],
  [51, "factory", [BASE, "industrial"]],
  [61, "temple", [BASE, "marble"]],
  [71, "snow", [BASE]],
  [81, "candy", [BASE, "food"]],
  [91, "castle", [BASE, "rock"]],
  [100, "castle", [BASE, "rock"]],
];
/** The tile sheets, base and expansions, by file name (the build adds a hash to the name). */
const EXPANSION_SHEET = /\/(tilemap_packed|marble_packed|rock_packed)[^/]*\.png$/;

let problems: string[] = [];
let sheetRequests: string[] = [];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the themes do not depend on the input");
  problems = await watchProblems(page);
  sheetRequests = [];
  page.on("request", (request) => {
    if (EXPANSION_SHEET.test(new URL(request.url()).pathname)) sheetRequests.push(request.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Jogar" }).click();
  await page.waitForFunction(() => window.__jorgeTest?.state().status === "playing");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test("each block of 10 levels has its theme and tilesets", async ({ page }) => {
  for (const [level, theme, tilesets] of EXPECTED) {
    await page.evaluate((n) => window.__jorgeTest?.openLevel(n), level);
    const info = await page.evaluate(() => window.__jorgeTest?.level());
    expect({ level, theme: info?.theme, tilesets: info?.tilesets }).toEqual({
      level,
      theme,
      tilesets,
    });
  }
});

test("level 1 loads no expansion sheet; 21, 31 and 21 again open without errors", async ({
  page,
}) => {
  // The base sheet has the same file name as three expansion sheets: level 1 asks for it alone.
  expect(sheetRequests).toHaveLength(1);
  for (const level of [21, 31, 21]) {
    await page.evaluate((n) => window.__jorgeTest?.openLevel(n), level);
    expect(await page.evaluate(() => window.__jorgeTest?.state().status)).toBe("playing");
  }
  // The farm sheet once, kept in the cache when level 21 opens again.
  expect(sheetRequests).toHaveLength(2);
  expect(await page.evaluate(() => window.__jorgeTest?.level()?.tilesets)).toEqual([BASE, "farm"]);
});
