import { describe, expect, it } from "vitest";
import { overlaps, spikeBox } from "./geometry.ts";
import {
  type DropState,
  dropArmed,
  dropBox,
  dropDistance,
  dropOffset,
  dropStep,
  dropTriggered,
  FALLER_IDLE,
  type FallerState,
  fallerDrop,
  fallerLanded,
  fallerShake,
  fallerSolid,
  fallerStep,
  moverPeriod,
  moverX,
  type PlatformBox,
  type Ride,
  type RideInput,
  ride,
  spikeAt,
  type TimedSpike,
  timedSpikeBox,
} from "./moving.ts";
import { MAX_FALL_SPEED } from "./physics.ts";

describe("moverX (ADR 0017, length 2, travel 3: 54 px)", () => {
  const spec = { left: 100, travel: 3 };

  it("waits at the left end from step 0 to 30", () => {
    for (const step of [0, 15, 30]) expect(moverX(spec, step)).toBe(100);
    expect(moverX(spec, 31)).toBeCloseTo(100 + 40 / 60);
  });

  it("reaches the right end at step 111 and waits there until 141", () => {
    expect(moverX(spec, 111)).toBeCloseTo(154);
    expect(moverX(spec, 141)).toBe(154);
    expect(moverX(spec, 142)).toBeCloseTo(154 - 40 / 60);
  });

  it("is back at the left end at step 222, the period", () => {
    expect(moverPeriod(3)).toBe(222);
    expect(moverX(spec, 222)).toBe(100);
    expect(moverX(spec, 222 + 111)).toBeCloseTo(154);
    expect(moverX(spec, 200)).toBeCloseTo(154 - (200 - 141) * (40 / 60));
  });
});

describe("falling platform (ADR 0017)", () => {
  /** States from the step the player lands (k = 0) on, one per step. */
  function run(steps: number): FallerState[] {
    let state = fallerLanded(FALLER_IDLE);
    const states = [state];
    for (let i = 1; i <= steps; i += 1) {
      state = fallerStep(state);
      states.push(state);
    }
    return states;
  }

  it("stays idle until landed on", () => {
    expect(fallerStep(FALLER_IDLE)).toBe(FALLER_IDLE);
    expect(fallerSolid(FALLER_IDLE)).toBe(true);
  });

  it("landed at step k: solid until k + 29, falls at k + 30, back at k + 210", () => {
    const states = run(211);
    expect(states.slice(0, 30).every(fallerSolid)).toBe(true);
    expect(states[29]?.kind).toBe("shaking");
    expect(states[30]?.kind).toBe("falling");
    expect(states.slice(30, 210).some(fallerSolid)).toBe(false);
    expect(states[210]).toEqual(FALLER_IDLE);
  });

  it("landing again while shaking changes nothing; after it is back, starts again", () => {
    const shaking = run(10)[10] as FallerState;
    expect(fallerLanded(shaking)).toBe(shaking);
    const falling = run(40)[40] as FallerState;
    expect(fallerLanded(falling)).toBe(falling);
    const back = run(210)[210] as FallerState;
    expect(fallerLanded(back)).toEqual({ kind: "shaking", steps: 0 });
  });

  it("falls 5 px a step (300 px/s) and only then", () => {
    expect(fallerDrop(FALLER_IDLE)).toBe(0);
    expect(fallerDrop({ kind: "shaking", steps: 5 })).toBe(0);
    expect(fallerDrop({ kind: "falling", steps: 0 })).toBe(0);
    expect(fallerDrop({ kind: "falling", steps: 10 })).toBe(50);
  });

  it("shakes while waiting, not with reduce effects (ADR 0009)", () => {
    const shakes = [0, 1, 2, 3].map((steps) => fallerShake({ kind: "shaking", steps }, false));
    expect(shakes).toEqual([1, 1, -1, -1]);
    expect(fallerShake({ kind: "shaking", steps: 2 }, true)).toBe(0);
    expect(fallerShake(FALLER_IDLE, false)).toBe(0);
  });
});

describe("ride (ADR 0017, landing and riding)", () => {
  const platform = (over: Partial<PlatformBox> = {}): PlatformBox => ({
    left: 100,
    right: 154,
    top: 200,
    dx: 0,
    solid: true,
    ...over,
  });
  const input = (over: Partial<RideInput> = {}): RideInput => ({
    prevBottom: 197,
    left: 140,
    right: 154,
    bottom: 203,
    vy: 100,
    onTerrain: false,
    ...over,
  });
  const out = (): Ride => ({ landedOn: -1, feetY: 0, carryDx: 0 });

  it("feet 3 px above in the step before and 3 px below now, crossing 1 px: lands", () => {
    const result = out();
    expect(ride(input({ left: 153, right: 167 }), [platform()], result)).toBe(true);
    expect(result).toEqual({ landedOn: 0, feetY: 200, carryDx: 0 });
  });

  it("touching the side only (0 px across) does not land", () => {
    expect(ride(input({ left: 154, right: 168 }), [platform()], out())).toBe(false);
  });

  it("going up through it does not land", () => {
    expect(ride(input({ vy: -200, prevBottom: 205, bottom: 199 }), [platform()], out())).toBe(
      false,
    );
  });

  it("feet below the top in the step before: passes through (jump that stops 2 px short)", () => {
    expect(ride(input({ prevBottom: 202, bottom: 204 }), [platform()], out())).toBe(false);
  });

  it("standing still on it (vy 0, feet on the top) lands again", () => {
    const result = out();
    expect(ride(input({ prevBottom: 200, bottom: 200.3, vy: 0 }), [platform()], result)).toBe(true);
    expect(result.feetY).toBe(200);
  });

  it("rides the platform's move, also on the way back", () => {
    const result = out();
    ride(input({ prevBottom: 200, bottom: 200.3 }), [platform({ dx: 2 / 3 })], result);
    expect(result.carryDx).toBeCloseTo(2 / 3);
    ride(input({ prevBottom: 200, bottom: 200.3 }), [platform({ dx: -2 / 3 })], result);
    expect(result.carryDx).toBeCloseTo(-2 / 3);
  });

  it("on the terrain at the same time: the terrain wins, no ride, still a landing", () => {
    const result = out();
    const onGround = input({ prevBottom: 200, bottom: 200, onTerrain: true });
    expect(ride(onGround, [platform({ dx: 1 })], result)).toBe(true);
    expect(result).toEqual({ landedOn: 0, feetY: 200, carryDx: 0 });
  });

  it("a falling platform that falls is not ground", () => {
    expect(ride(input(), [platform({ solid: false })], out())).toBe(false);
  });

  it("of two platforms crossed, the higher one", () => {
    const result = out();
    const low = platform({ top: 202 });
    expect(ride(input(), [low, platform()], result)).toBe(true);
    expect(result.landedOn).toBe(1);
  });

  it("back in place with the player inside: no landing until it comes from above", () => {
    // The platform came back around a player whose feet were already below its top.
    expect(ride(input({ prevBottom: 210, bottom: 211 }), [platform()], out())).toBe(false);
  });
});

describe("spikeAt (ADR 0017, spike-timed)", () => {
  const out: TimedSpike = { state: "raised", visiblePx: 0, hurts: false };
  const at = (phase: number, steps: number) => ({ ...spikeAt(phase, steps, out) });

  it("phase 0: up and hurting from step 0 to 89", () => {
    for (const s of [0, 45, 89])
      expect(at(0, s)).toEqual({ state: "raised", visiblePx: 9, hurts: true });
  });

  it("goes down from 90 to 101, hurting only above the tip", () => {
    for (let s = 90; s <= 101; s += 1) {
      const spike = at(0, s);
      expect(spike.state).toBe("lowering");
      expect(spike.hurts).toBe(spike.visiblePx > 2);
      expect(Number.isInteger(spike.visiblePx)).toBe(true);
    }
    expect(at(0, 90).visiblePx).toBeGreaterThan(2);
    expect(at(0, 101).visiblePx).toBe(0);
  });

  it("is down from 102 to 173 with the 2 px tip from 150 on, never hurting", () => {
    for (let s = 102; s <= 173; s += 1) {
      expect(at(0, s)).toEqual({ state: "lowered", visiblePx: s >= 150 ? 2 : 0, hurts: false });
    }
  });

  it("goes up from 174 to 179, hurting above the tip, and 180 is step 0", () => {
    for (let s = 174; s <= 179; s += 1) {
      const spike = at(0, s);
      expect(spike.state).toBe("rising");
      expect(spike.hurts).toBe(spike.visiblePx > 2);
    }
    expect(at(0, 179).visiblePx).toBe(9);
    expect(at(0, 180)).toEqual(at(0, 0));
  });

  it("phase 1 is step 45 of phase 0, and phase 3 wraps around the period", () => {
    expect(at(1, 0)).toEqual(at(0, 45));
    expect(at(1, 135)).toEqual(at(0, 0));
    expect(at(3, 135)).toEqual(at(0, 90));
    expect(at(3, 44)).toEqual(at(0, 179));
  });

  it("phase shifts the cycle by quarters: 2 starts going down, 3 starts down", () => {
    expect(at(2, 0).state).toBe("lowering");
    expect(at(3, 0)).toMatchObject({ state: "lowered", hurts: false });
    expect(at(1, 0).state).toBe("raised");
  });

  it("box: up, the fixed spike's; with 5 px shown, its top 5 px above the bottom", () => {
    const box = { left: 0, top: 0, right: 0, bottom: 0 };
    const cell = { col: 3, row: 11 };
    expect({ ...timedSpikeBox(cell, 9, box) }).toEqual(spikeBox(cell));
    expect(timedSpikeBox(cell, 5, box)).toMatchObject({ top: 12 * 18 - 5, bottom: 12 * 18 });
  });
});

describe("spike-drop (ADR 0017)", () => {
  /** A state of `kind` with the given fields, the rest at 0. */
  const at = (kind: DropState["kind"], fields: Partial<DropState> = {}): DropState => ({
    ...dropArmed(),
    kind,
    ...fields,
  });
  // Row 7, floor on row 12: 4 free cells, 81 px from the bottom of the box to the floor.
  const spec = { col: 10, row: 7, floorRow: 12 };

  it("is 81 px over its floor; 45 with 2 free cells, 153 with 8", () => {
    expect(dropDistance(spec)).toBe(81);
    expect(dropDistance({ col: 0, row: 9, floorRow: 12 })).toBe(45);
    expect(dropDistance({ col: 0, row: 3, floorRow: 12 })).toBe(153);
  });

  it("triggered at k: shakes to k + 29, falls from k + 30, hits at k + 54, back at k + 234", () => {
    const k = 5;
    const state = dropArmed();
    const kinds: Record<number, string> = {};
    for (let s = 0; s <= k + 240; s += 1) {
      dropStep(spec, state, s === k);
      kinds[s] = state.kind;
      if (s === k + 52 && state.kind === "falling") expect(state.vy).toBe(MAX_FALL_SPEED);
      if (s === k + 53 && state.kind === "falling") expect(state.y).toBeLessThan(81);
    }
    expect(kinds[k - 1]).toBe("armed");
    expect(kinds[k]).toBe("shaking");
    expect(kinds[k + 29]).toBe("shaking");
    expect(kinds[k + 30]).toBe("falling");
    expect(kinds[k + 53]).toBe("falling");
    expect(kinds[k + 54]).toBe("gone");
    expect(kinds[k + 233]).toBe("gone");
    expect(kinds[k + 234]).toBe("armed");
  });

  it("falls with the player's gravity, capped from the 22nd step of the fall", () => {
    const state = at("falling");
    for (let n = 1; n <= 22; n += 1) {
      dropStep(spec, state, false);
      if (state.kind !== "falling") throw new Error("hit too soon");
      expect(state.vy).toBeCloseTo(Math.min((n * 1000) / 60, 360), 6);
    }
  });

  it("the trigger changes nothing out of armed", () => {
    const shaking = at("shaking", { steps: 3 });
    expect(dropStep(spec, shaking, true)).toEqual(at("shaking", { steps: 4 }));
    const falling = at("falling", { y: 10, vy: 100 });
    expect(dropStep(spec, falling, true).kind).toBe("falling");
  });

  /** The 14×20 body standing on the floor (row 12), centred in `col`, shifted by `dx`. */
  const body = (col: number, dx = 0, bottom = 12 * 18) => ({
    left: col * 18 + 2 + dx,
    right: col * 18 + 16 + dx,
    top: bottom - 20,
    bottom,
  });

  it("triggers from column c − 1 under the spike, not from c − 2 or on the block", () => {
    expect(dropTriggered(spec, body(9))).toBe(true);
    expect(dropTriggered(spec, body(11))).toBe(true);
    expect(dropTriggered(spec, body(8))).toBe(false);
    expect(dropTriggered(spec, body(8, 3))).toBe(true); // entering c − 1
    expect(dropTriggered(spec, body(10, 0, 6 * 18))).toBe(false); // on the block (row 6)
  });

  it("triggers only inside the passage: below the spike's cell and above the floor", () => {
    // Bottom on the bottom of the spike's cell (row 7): not yet in the passage.
    expect(dropTriggered(spec, body(10, 0, 8 * 18))).toBe(false);
    expect(dropTriggered(spec, body(10, 0, 8 * 18 + 1))).toBe(true);
    // Top on the top of the floor: below the passage.
    expect(dropTriggered(spec, { left: 182, right: 196, top: 12 * 18, bottom: 12 * 18 + 20 })).toBe(
      false,
    );
    expect(
      dropTriggered(spec, { left: 182, right: 196, top: 12 * 18 - 1, bottom: 12 * 18 + 19 }),
    ).toBe(true);
  });

  it("hurts on the ceiling and falling, never gone; standing in c − 1 is not hit", () => {
    const box = { left: 0, top: 0, right: 0, bottom: 0 };
    expect(dropBox(spec, dropArmed(), box)).toBe(true);
    expect({ ...box }).toEqual({ left: 182, right: 196, top: 126, bottom: 135 });
    expect(overlaps(box, { ...body(10), top: 130 })).toBe(true); // a jump into it
    expect(dropBox(spec, at("falling", { y: 70, vy: 360 }), box)).toBe(true);
    expect(overlaps(box, body(10))).toBe(true);
    expect(overlaps(box, body(9))).toBe(false);
    expect(dropBox(spec, at("gone"), box)).toBe(false);
  });

  it("is drawn shaking, or 2 px down and still with reduced effects", () => {
    const out = { x: 0, y: 0 };
    const shaking = at("shaking", { steps: 2 });
    expect({ ...dropOffset(shaking, false, out) }).toEqual({ x: -1, y: 0 });
    expect({ ...dropOffset(shaking, true, out) }).toEqual({ x: 0, y: 2 });
    expect({ ...dropOffset(at("falling", { y: 12.5 }), true, out) }).toEqual({
      x: 0,
      y: 12.5,
    });
    expect({ ...dropOffset(dropArmed(), false, out) }).toEqual({ x: 0, y: 0 });
  });
});
