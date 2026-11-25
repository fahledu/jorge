import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// Lava and fireballs (plan 1h4b): walking into a pool or falling into a pit kills with its
// own notice; a pit with a fireball is crossed by waiting for it to go back into the lava. The
// levels are read from the versioned files, so the test does not fix level numbers or columns.
interface LevelFile {
  width: number;
  layers: {
    name: string;
    data?: number[];
    objects?: { id: number; type: string; x: number; y: number }[];
  }[];
}

const TILE = 18;
/** Lava: the water surface GID of the base palette (plan 1h4b). */
const LAVA = 34;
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

/** The first level and cell that fit, by the level files. */
function find<T>(fits: (level: LevelFile, at: (c: number, r: number) => number) => T | null): {
  n: number;
  found: T;
} {
  for (let n = 2; n <= 100; n += 1) {
    const level = read(n);
    const terrain = level.layers.find((l) => l.name === "terrain")?.data ?? [];
    const at = (c: number, r: number): number =>
      c < 0 || c >= level.width ? -1 : (terrain[r * level.width + c] ?? 0);
    const found = fits(level, at);
    if (found !== null) return { n, found };
  }
  throw new Error("no level fits");
}

async function feet(page: Page): Promise<{ col: number; row: number }> {
  const player = await page.evaluate(() => window.__jorgeTest?.player());
  if (!player) throw new Error("no player");
  return { col: Math.floor(player.x / TILE), row: Math.floor((player.bottom - 1) / TILE) };
}

async function open(page: Page, n: number, col: number, row: number): Promise<void> {
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), { c: col, r: row });
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
}

let problems: string[] = [];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the lava does not depend on the input");
  problems = await watchProblems(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Jogar" }).click();
  await page.waitForFunction(() => window.__jorgeTest?.state().status === "playing");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test("walking into a pool of lava shows 'Ops! Você caiu na lava.'", async ({ page }) => {
  // A pool sunk into the ground (row r), with 2 cells of ground left of it and air above.
  const { n, found } = find((level, at) => {
    for (let c = 2; c < level.width; c += 1) {
      for (let r = 1; r < 14; r += 1) {
        if (at(c, r) !== LAVA || at(c, r + 1) === LAVA || at(c, r + 1) === 0) continue;
        const ground = (x: number) => at(x, r) > 0 && at(x, r) !== LAVA && at(x, r - 1) === 0;
        if (ground(c - 1) && ground(c - 2)) return { col: c, row: r - 1 };
      }
    }
    return null;
  });
  await open(page, n, found.col - 2, found.row);
  await page.keyboard.down("ArrowRight");
  await expect(page.getByRole("status")).toContainText("Ops! Você caiu na lava.");
  await page.keyboard.up("ArrowRight");
});

test("falling into a lava pit shows the same notice, with hearts left", async ({ page }) => {
  // The left bank of a pit: ground on row 12 at c − 1 and c − 2, lava on row 13 at c.
  const { n, found } = find((level, at) => {
    for (let c = 2; c < level.width; c += 1) {
      if (at(c, 13) === LAVA && at(c, 12) === 0 && at(c - 1, 12) > 0 && at(c - 2, 12) > 0)
        if (at(c - 1, 11) === 0 && at(c - 2, 11) === 0) return { col: c };
    }
    return null;
  });
  await open(page, n, found.col - 2, 11);
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts)).toBe(3);
  await page.keyboard.down("ArrowRight");
  await expect(page.getByRole("status")).toContainText("Ops! Você caiu na lava.");
  await page.keyboard.up("ArrowRight");
});

test("waits for the fireball to hide in the lava and jumps the pit unhurt", async ({ page }) => {
  const { n, found } = find((level) => {
    const ball = (level.layers.find((l) => l.name === "spawns")?.objects ?? []).find(
      (o) => o.type === "fireball",
    );
    return ball ? { id: ball.id, col: Math.floor(ball.x / TILE) } : null;
  });
  // The pit is the ball's column and one each side; wait 2 columns left of it, feet on 11.
  const pitLeft = found.col - 1;
  await open(page, n, pitLeft - 2, 11);
  // As a player waiting at the edge: start the run on the step the ball goes back down.
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve) => {
        let wasHidden = true;
        const check = (): void => {
          const ball = window.__jorgeTest?.moving()?.fireballs.find((f) => f.id === id);
          const hidden = ball?.state === "hidden";
          if (hidden && !wasHidden) resolve();
          else {
            wasHidden = hidden;
            requestAnimationFrame(check);
          }
        };
        check();
      }),
    found.id,
  );
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(pitLeft + 3);
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts), `level ${n}`).toBe(3);
  expect(await page.evaluate(() => window.__jorgeTest?.state().status)).toBe("playing");
});
