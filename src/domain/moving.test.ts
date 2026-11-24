import { describe, expect, it } from "vitest";
import {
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
} from "./moving.ts";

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
