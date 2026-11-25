import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// Alternative routes (ADR 0016, plan 1h2): falling into the tunnel and walking in it, and
// walking the main route under the high band; with plan 1h4, jumping a spike under the band
// (ADR 0013, jump under a ceiling) and waiting for a spike-timed in the tunnel (ADR 0017). The levels are read from the versioned files,
// so the test does not fix level numbers or columns.
interface LevelFile {
  width: number;
  layers: {
    name: string;
    data?: number[];
    objects?: { id: number; x: number; y: number; width: number; type: string }[];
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

/** Fixed spike tile of the base palette, the same in every theme. */
const SPIKE_GID = 69;

test("jumps one spike under the high band, with 4 free rows over the feet", async ({ page }) => {
  // A spike on the feet row (11) of the main route, the band (row 6) over 3 columns each side,
  // rows 7 to 10 free, floor each side and nothing else on row 11.
  let found: { n: number; col: number } | null = null;
  for (let n = 2; n <= 100 && found === null; n += 1) {
    const level = read(n);
    const terrain = terrainOf(level);
    const at = (c: number, r: number): number => terrain[r * level.width + c] ?? 0;
    for (let c = 4; c < level.width - 4 && found === null; c += 1) {
      if (at(c, 11) !== SPIKE_GID) continue;
      const near = [-3, -2, -1, 0, 1, 2, 3].map((d) => c + d);
      const fits =
        near.every((x) => at(x, 6) !== 0 && [7, 8, 9, 10].every((r) => at(x, r) === 0)) &&
        near.every(
          (x) => x === c || (at(x, 11) === 0 && at(x, 12) !== 0 && at(x, 12) !== SPIKE_GID),
        );
      if (fits) found = { n, col: c };
    }
  }
  if (found === null) throw new Error("no spike under the high band");
  const { n, col } = found;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate((c) => window.__jorgeTest?.placePlayer(c, 11), col - 2);
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(col + 2);
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts), `level ${n}`).toBe(3);
  expect((await feet(page)).row).toBe(11);
});

test("waits for a spike-timed on the tunnel floor to go down and walks past it", async ({
  page,
}) => {
  // A spike-timed on the floor of a tunnel (row 12, ceiling on 9) with floor each side.
  let found: { n: number; id: number; col: number } | null = null;
  for (let n = 2; n <= 100 && found === null; n += 1) {
    const level = read(n);
    const terrain = terrainOf(level);
    const at = (c: number, r: number): number => terrain[r * level.width + c] ?? 0;
    const objects = level.layers.find((l) => l.name === "spawns")?.objects ?? [];
    // No enemy where the player waits and walks (a frozen enemy still hurts).
    const enemyNear = (c: number): boolean =>
      objects.some(
        (e) =>
          ["walker", "flyer", "spiky", "flyer-v"].includes(e.type) &&
          Math.abs(Math.floor(e.x / TILE) - c) <= 5,
      );
    for (const o of objects) {
      const c = Math.floor(o.x / TILE);
      if (o.type !== "spike-timed" || Math.floor(o.y / TILE) !== 12) continue;
      if (at(c, 9) !== 0 && at(c, 13) !== 0 && !enemyNear(c)) {
        found = { n, id: o.id, col: c };
        break;
      }
    }
  }
  if (found === null) throw new Error("no spike-timed in a tunnel");
  const { n, id, col } = found;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate((c) => window.__jorgeTest?.placePlayer(c, 12), col - 2);
  // Wait in the page for the step it goes down, as a player waiting beside it would.
  await page.evaluate(
    (spikeId) =>
      new Promise<void>((resolve) => {
        let wasDown = true;
        const check = (): void => {
          const timed = window.__jorgeTest?.moving()?.timedSpikes.find((t) => t.id === spikeId);
          const down = timed?.state === "lowered";
          if (down && !wasDown) resolve();
          else {
            wasDown = down;
            requestAnimationFrame(check);
          }
        };
        check();
      }),
    id,
  );
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(col + 2);
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts), `level ${n}`).toBe(3);
  expect((await feet(page)).row).toBe(12);
});

test("walks the high band of a route-exit to its end and drops to the main route", async ({
  page,
}) => {
  // A level whose high route comes back (revision 1h4c): the band ends inside a route-exit.
  let found: { n: number; end: number } | null = null;
  for (let n = 2; n <= 100 && found === null; n += 1) {
    const level = read(n);
    if (!/high-exit-/.test(chunksOf(level)) || !/,finish$/.test(chunksOf(level))) continue;
    const terrain = terrainOf(level);
    const zone = level.layers.find((l) => l.name === "routes")?.objects ?? [];
    const end = Math.max(...zone.map((o) => (o.x + o.width) / TILE)) - 1;
    // The band is on row 6 under the last zone column, free over it.
    if ((terrain[6 * level.width + end] ?? 0) !== 0 && (terrain[5 * level.width + end] ?? 0) === 0)
      found = { n, end };
  }
  if (found === null) throw new Error("no level with a high route-exit");
  const { n, end } = found;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate((c) => window.__jorgeTest?.placePlayer(c, 5), end - 2);
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(end + 2);
  await page.keyboard.up("ArrowRight");
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  expect((await feet(page)).row, `level ${n}`).toBe(11);
  expect(await page.evaluate(() => window.__jorgeTest?.state().status)).toBe("playing");
});
