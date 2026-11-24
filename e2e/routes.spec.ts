import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// Alternative routes (ADR 0016, plan 1h2): falling into the tunnel and walking in it, and
// walking the main route under the high band. The levels are read from the versioned files,
// so the test does not fix level numbers or columns.
interface LevelFile {
  width: number;
  layers: {
    name: string;
    data?: number[];
    objects?: { x: number; width: number; type: string }[];
  }[];
  properties: { name: string; value: unknown }[];
}

const TILE = 18;
const read = (n: number): LevelFile =>
  JSON.parse(
    readFileSync(
      path.join(
        import.meta.dirname,
        "..",
        "levels/generated",
        `${String(n).padStart(3, "0")}.json`,
      ),
      "utf8",
    ),
  );
const chunksOf = (level: LevelFile): string =>
  String(level.properties.find((p) => p.name === "chunks")?.value ?? "");
const terrainOf = (level: LevelFile): number[] =>
  level.layers.find((l) => l.name === "terrain")?.data ?? [];
/** First column of the zone: in a tunnel level, the column of the hole over the tunnel. */
const zoneStart = (level: LevelFile): number =>
  Math.min(
    ...(level.layers.find((l) => l.name === "routes")?.objects ?? []).map((o) => o.x / TILE),
  );

/** The first level whose route is of the kind, by the chunk names. */
function firstLevel(kind: "high" | "tunnel"): { n: number; level: LevelFile } {
  for (let n = 2; n <= 100; n += 1) {
    const level = read(n);
    if (chunksOf(level).includes(`finish-${kind}`)) return { n, level };
  }
  throw new Error(`no level with a ${kind} route`);
}

/** The cell of the player's feet. */
async function feet(page: Page): Promise<{ col: number; row: number }> {
  const player = await page.evaluate(() => window.__jorgeTest?.player());
  if (!player) throw new Error("no player");
  return { col: Math.floor(player.x / TILE), row: Math.floor((player.bottom - 1) / TILE) };
}

let problems: string[] = [];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the routes do not depend on the input");
  problems = await watchProblems(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Jogar" }).click();
  await page.waitForFunction(() => window.__jorgeTest?.state().status === "playing");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test("falls through the hole into the tunnel and walks along it", async ({ page }) => {
  const { n, level } = firstLevel("tunnel");
  // The zone of a tunnel entry starts at the hole: the roof is open there, closed after it.
  const hole = zoneStart(level);
  const terrain = terrainOf(level);
  expect(terrain[9 * level.width + hole], `level ${n}: hole`).toBe(0);
  expect(terrain[9 * level.width + hole + 1], `level ${n}: roof`).not.toBe(0);
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  // Feet on row 8, beside the hole; walking right drops to the floor of the tunnel (row 12).
  await page.evaluate((col) => window.__jorgeTest?.placePlayer(col, 8), hole - 1);
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).row).toBe(12);
  const entered = await feet(page);
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(entered.col + 10);
  await page.keyboard.up("ArrowRight");
  expect((await feet(page)).row).toBe(12);
  expect(await page.evaluate(() => window.__jorgeTest?.state().status)).toBe("playing");
});

test("walks the main route under the high band without stopping", async ({ page }) => {
  const { n, level } = firstLevel("high");
  const terrain = terrainOf(level);
  const at = (col: number, row: number): number => terrain[row * level.width + col] ?? 0;
  const enemyCols = new Set(
    (level.layers.find((l) => l.name === "spawns")?.objects ?? [])
      .filter((o) => ["walker", "flyer", "spiky", "flyer-v"].includes(o.type))
      .map((o) => Math.floor(o.x / TILE)),
  );
  // Six columns of floor (row 12) under the band (row 6), nothing on row 11, no enemy.
  const stretch = (col: number): boolean =>
    Array.from({ length: 6 }, (_, k) => col + k).every(
      (c) => at(c, 12) !== 0 && at(c, 6) !== 0 && at(c, 11) === 0 && !enemyCols.has(c),
    );
  let first = zoneStart(level);
  while (first < level.width && !stretch(first)) first += 1;
  expect(first, `level ${n}`).toBeLessThan(level.width);
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate((col) => window.__jorgeTest?.placePlayer(col, 11), first);
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(first + 5);
  await page.keyboard.up("ArrowRight");
  expect((await feet(page)).row).toBe(11);
});
