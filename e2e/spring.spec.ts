import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// Spring crossing (ADR 0013, revision 1h4b2): running onto the spring launches the player
// over a gap of 2 to the top of a wall 5 rows up, which a jump cannot reach. The level is
// read from the versioned files, so the test does not fix level numbers or columns.
interface LevelFile {
  width: number;
  layers: { name: string; data?: number[]; objects?: { type: string; x: number; y: number }[] }[];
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

let problems: string[] = [];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the spring does not depend on the input");
  problems = await watchProblems(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Jogar" }).click();
  await page.waitForFunction(() => window.__jorgeTest?.state().status === "playing");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test("runs onto the spring and lands on the wall a jump cannot reach", async ({ page }) => {
  // The first spring of a generated level with a wall 3 columns right of it, top 5 rows up.
  let found: { n: number; col: number; row: number } | null = null;
  for (let n = 2; n <= 100 && found === null; n += 1) {
    const level = read(n);
    const terrain = level.layers.find((l) => l.name === "terrain")?.data ?? [];
    const at = (c: number, r: number): number => terrain[r * level.width + c] ?? 0;
    for (const o of level.layers.find((l) => l.name === "spawns")?.objects ?? []) {
      if (o.type !== "spring") continue;
      const col = Math.floor(o.x / TILE);
      const row = Math.floor(o.y / TILE);
      if (at(col + 3, row - 4) !== 0 && at(col + 3, row - 5) === 0) {
        found = { n, col, row };
        break;
      }
    }
  }
  if (found === null) throw new Error("no spring crossing");
  const { n, col, row } = found;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), { c: col - 2, r: row });
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  // Running right only, no jump key: the spring does the climb. Watched in the page, frame by
  // frame: the wall is 2 columns wide, so a held key walks off it soon after the landing.
  const landed = page.evaluate(
    ({ wallCol, top }) =>
      new Promise<boolean>((resolve) => {
        const started = performance.now();
        const check = (): void => {
          const player = window.__jorgeTest?.player();
          const col = player ? Math.floor(player.x / 18) : -1;
          const feetRow = player ? Math.floor((player.bottom - 1) / 18) : -1;
          if (player?.onGround && col >= wallCol && feetRow === top) resolve(true);
          else if (performance.now() - started > 5000) resolve(false);
          else requestAnimationFrame(check);
        };
        check();
      }),
    { wallCol: col + 3, top: row - 5 },
  );
  await page.keyboard.down("ArrowRight");
  expect(await landed, `level ${n}`).toBe(true);
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => window.__jorgeTest?.state().status), `level ${n}`).toBe(
    "playing",
  );
});
