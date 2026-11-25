// Difficulty curve of ADR 0013: blocks of 10 levels (tiers), the window of chunk
// difficulties each tier draws from, how many chunks and how many enemies a level has.

const LEVELS_PER_TIER = 10;
/** Last level number (ADR 0013). */
export const LEVEL_COUNT = 100;
/** Flyers take part from this tier on (ADR 0013). */
export const FLYER_MIN_TIER = 3;
/** The spiky takes part from this tier on, the vertical flyer from the next (ADR 0014). */
export const SPIKY_MIN_TIER = 4;
export const FLYER_V_MIN_TIER = 5;

/** Difficulty block of a level: 1 for levels 1–10, 10 for 91–100. */
export function tierOf(levelNumber: number): number {
  return Math.ceil(levelNumber / LEVELS_PER_TIER);
}

/** Middle chunks of a level, between the start and the finish: 8 up to level 12, 16 on 100. */
export function middleChunkCount(levelNumber: number): number {
  return 8 + Math.floor((levelNumber - 1) / 12);
}

/** Share of the eligible enemies that stay active: 0.8 on level 1, 1 on level 100 (revision 1h4). */
export function enemyDensity(levelNumber: number): number {
  return 0.8 + (0.2 * (levelNumber - 1)) / (LEVEL_COUNT - 1);
}

/** Hearts kept active in a level: 1 in tiers 1 to 3, 4 in tier 10 (ADR 0013). */
export function activeHeartCount(tier: number): number {
  return 1 + Math.floor((tier - 1) / 3);
}

const MAX_DIFFICULTY = 10;

/** Difficulties a tier draws its middle chunks from, inclusive: two below to one above (revision 1h4). */
export function difficultyWindow(tier: number): { min: number; max: number } {
  return { min: Math.max(1, tier - 2), max: Math.min(MAX_DIFFICULTY, tier + 1) };
}

/** Draw weight of a middle chunk: 3 at the tier, 2 one below, 1 two below or one above, 0 outside. */
export function chunkWeight(tier: number, difficulty: number): number {
  const below = tier - difficulty;
  if (below === 0) return 3;
  if (below === 1) return 2;
  if (below === 2 || below === -1) return 1;
  return 0;
}
