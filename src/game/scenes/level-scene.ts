import Phaser from "phaser";
import tilesUrl from "../../../assets/kenney/Tilemap/tilemap_packed.png";
import backgroundsUrl from "../../../assets/kenney/Tilemap/tilemap-backgrounds_packed.png";
import charactersUrl from "../../../assets/kenney/Tilemap/tilemap-characters_packed.png";
import hazardsUrl from "../../../assets/own/hazards.png";
import {
  type AttemptState,
  type EnemyContact,
  type ItemContact,
  initialAttempt,
  invulnerabilityAlpha,
  stepAttempt,
} from "../../domain/attempt.ts";
import type { CommandFrame, CommandState } from "../../domain/commands.ts";
import { deathFinished, deathPose } from "../../domain/death.ts";
import {
  defeatFinished,
  defeatPose,
  ENEMY_SPEED,
  enemyBox,
  initialPatrol,
  isStomp,
  isStompable,
  type PatrolState,
  patrolAxis,
  stepPatrol,
} from "../../domain/enemies.ts";
import {
  ColumnIndex,
  cellOf,
  feetIn,
  flagZone,
  itemBox,
  knockbackDirection,
  overlaps,
  type Rect,
  spikeBox,
  springBox,
} from "../../domain/geometry.ts";
import { hudFields } from "../../domain/hud.ts";
import { lavaBox } from "../../domain/lava.ts";
import type {
  LevelDropSpike,
  LevelEnemy,
  LevelItem,
  LevelPlatform,
  LevelTimedSpike,
} from "../../domain/level.ts";
import {
  initialMovement,
  knockback,
  type MovementState,
  type MovementStep,
  springBounce,
  springLaunches,
  stepMovement,
  stompBounce,
} from "../../domain/movement.ts";
import {
  type DropState,
  dropArmed,
  dropBox,
  dropOffset,
  dropStep,
  dropTriggered,
  FALLER_IDLE,
  type FallerState,
  FIREBALL_FRAME_TOP,
  type Fireball,
  type FireballState,
  fallerDrop,
  fallerLanded,
  fallerShake,
  fallerSolid,
  fallerStep,
  fireballAt,
  fireballBox,
  type MoverSpec,
  moverX,
  type PlatformBox,
  type Ride,
  ride,
  SPIKE_HEIGHT,
  spikeAt,
  type TimedSpike,
  type TimedSpikeState,
  timedSpikeBox,
} from "../../domain/moving.ts";
import { isBelowMap, PLAYER_BODY, STEP_MS } from "../../domain/physics.ts";
import { GAME_HEIGHT, GAME_WIDTH } from "../../domain/scale.ts";
import { runningPoints, type ScoreSummary, scoreSummary } from "../../domain/score.ts";
import type { Theme } from "../../domain/theme.ts";
import {
  COIN_TILE,
  FLAG_TILES,
  gidOf,
  HAZARD_FRAMES,
  HEART_TILES,
  PLATFORM_TILES,
  platformFrames,
  SECRET_TILE,
  SPIKE_TILES,
  SPRING_TILES,
  WINGS_TILE,
} from "../../domain/tiles.ts";
import { MAP_HEIGHT, TILE_SIZE } from "../../domain/tmj.ts";
import { Enemy } from "../entities/enemy.ts";
import { CHARACTERS, Player } from "../entities/player.ts";
import type { EventBus } from "../events.ts";
import { Hud } from "../hud.ts";
import type { LevelData } from "../levels.ts";
import { EXPANSION_TEXTURES, type ThemeLook, themeLook } from "../themes.ts";

const TILES = "tiles";
/** Lava and fireball of plan 1h4b, from `assets/own/`. */
const HAZARDS = "hazards";
const BACKGROUNDS = "backgrounds";
const FLAG_WAVE = "flag-wave";
/** Flag cloth animation, frames per second. */
const FLAG_FPS = 4;
/**
 * Background of the level's theme (ADR 0015, `src/game/themes.ts`): a flat sky, then one
 * strip of the background sheet (2 cells of 24 px wide, opaque) with a band of clouds and
 * hills and a base under it. The band starts 2 tiles above the ground under the start and
 * ends 12 px above it (plan 1g, decision 4: top at 180 px on level 1, ground on row 12),
 * so the hills show behind the terrain. It does not follow the ground along the level.
 */
const BAND_HEIGHT = 24;
const BAND_ABOVE_GROUND = 2 * TILE_SIZE;

function backgroundStrips(groundRow: number) {
  const top = Math.min(
    Math.max(0, groundRow * TILE_SIZE - BAND_ABOVE_GROUND),
    GAME_HEIGHT - BAND_HEIGHT,
  );
  return {
    skyHeight: top,
    strips: [
      { frame: "band", sheetY: 24, y: top, height: BAND_HEIGHT },
      { frame: "base", sheetY: 48, y: top + BAND_HEIGHT, height: GAME_HEIGHT - top - BAND_HEIGHT },
    ],
  };
}

/**
 * Copies one cell row of the strip into `context`: the strip's own sky color becomes the
 * theme's sky, and the rest is multiplied by the tint, if any.
 */
function paintStrip(
  context: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  look: ThemeLook,
  sheetY: number,
): void {
  const { x, width } = look.strip;
  context.drawImage(sheet, x, sheetY, width, BAND_HEIGHT, 0, 0, width, BAND_HEIGHT);
  // The top-left pixel of the band row is the strip's sky in the 4 strips of the pack
  // (checked in plan 1g2); a strip drawn otherwise would swap the wrong color.
  const sky = context.getImageData(0, 0, 1, 1).data;
  const strip = context.getImageData(0, 0, width, BAND_HEIGHT);
  const px = strip.data;
  const channel = (color: number, shift: number) => (color >> shift) & 0xff;
  for (let i = 0; i < px.length; i += 4) {
    if (sheetY === 24 && px[i] === sky[0] && px[i + 1] === sky[1] && px[i + 2] === sky[2]) {
      px[i] = channel(look.sky, 16);
      px[i + 1] = channel(look.sky, 8);
      px[i + 2] = channel(look.sky, 0);
    } else if (look.tint !== null) {
      px[i] = Math.round(((px[i] ?? 0) * channel(look.tint, 16)) / 255);
      px[i + 1] = Math.round(((px[i + 1] ?? 0) * channel(look.tint, 8)) / 255);
      px[i + 2] = Math.round(((px[i + 2] ?? 0) * channel(look.tint, 0)) / 255);
    }
  }
  context.putImageData(strip, 0, 0);
}
/** The background scrolls at half the speed of the terrain (plan 1b). */
const BACKGROUND_SCROLL = 0.5;
/** The spring shows compressed this long after a launch, ms (plan 1d). */
const SPRING_COMPRESSED_MS = 150;
/** Halo of the death effect: ellipse size and line, px; how far above the frame. */
const HALO = { width: 10, height: 3, line: 1, above: 1 } as const;
/**
 * The wings tile (18 px) is narrower than the player (24 px): drawn at twice the size
 * (whole scale, crisp pixels) so they stick out on both sides. The drawing fills the
 * bottom half of the tile, so the origin sits on it; a flap lifts them a little.
 */
const WINGS_SCALE = 2;
const WINGS_ORIGIN_Y = 0.75;
const WINGS_RISE = 2;
const WINGS_FLAP_PX = 2;

/** Who owns the keyboard: the level while playing, the menus otherwise. */
export interface LevelControls {
  commands: CommandState;
  setEnabled(enabled: boolean): void;
}

export interface LevelSceneData {
  level: LevelData;
  bus: EventBus;
  controls: LevelControls;
  /** Starts at 1 and goes up on every restart (death or "play again"). */
  attempt: number;
  /** "Reduce effects" now: no blinking nor motion in the effects (ADR 0009). */
  reduceEffects: () => boolean;
  /** Colors from the design tokens, as 0xRRGGBB. */
  colors: { hud: number; text: number; halo: number };
  /** "FASE" on the HUD (strings.ts) and the UI font family (tokens). */
  levelWord: string;
  font: string;
  /**
   * Draws the secret item where its spawn is, with no contact (plan 1g2, decision 4): only
   * `?segredo=1` in `pnpm dev` turns it on; the challenge mode replaces it in item 1i2.
   */
  showSecret: boolean;
  /**
   * `?coluna=N` in `pnpm dev`: the attempt starts (and restarts) on the firm ground nearest
   * column N, the highest one in that column; null starts at the level's start.
   */
  startCol: number | null;
}

export type LevelStatus = "playing" | "paused" | "completed" | "dying" | "loading";

/** A coin or heart on the map. */
interface Pickup {
  contact: ItemContact;
  box: Rect;
  image: Phaser.GameObjects.Image;
}

interface Spring {
  box: Rect;
  image: Phaser.GameObjects.Image;
  compressedMs: number;
}

interface EnemyEntry {
  info: LevelEnemy;
  patrol: PatrolState;
  box: Rect;
  sprite: Enemy;
  /** Time since it was defeated, ms; null while alive. */
  defeatedMs: number | null;
}

/** A platform of ADR 0017 on the map: its cells' images and the box it lands with. */
interface PlatformEntry {
  info: LevelPlatform;
  /** Left end and travel of a mover, made once (no allocation per step). */
  spec: MoverSpec;
  images: Phaser.GameObjects.Image[];
  box: PlatformBox;
  /** Only on a falling platform. */
  faller: FallerState;
}

/** A `spike-timed` on the map (ADR 0017): its image, its cycle and its box. */
interface TimedSpikeEntry {
  info: LevelTimedSpike;
  image: Phaser.GameObjects.Image;
  spike: TimedSpike;
  box: Rect;
}

/** A fireball over a lava pit (plan 1h4b): its image, its cycle and its box. */
interface FireballEntry {
  info: LevelTimedSpike;
  image: Phaser.GameObjects.Image;
  ball: Fireball;
  box: Rect;
}

/** A `spike-drop` on the map (ADR 0017); `box` is valid only when `hurts`. */
interface DropSpikeEntry {
  info: LevelDropSpike;
  image: Phaser.GameObjects.Image;
  state: DropState;
  box: Rect;
  hurts: boolean;
}

/** What the E2E test hooks read about the platforms and the moving spikes (ADR 0010). */
export interface MovingSnapshot {
  movers: { id: number; left: number; col: number; row: number; length: number }[];
  fallers: { id: number; col: number; row: number; state: FallerState["kind"] }[];
  timedSpikes: { id: number; col: number; row: number; state: TimedSpikeState; hurts: boolean }[];
  dropSpikes: { id: number; col: number; row: number; state: DropState["kind"] }[];
  fireballs: { id: number; col: number; row: number; state: FireballState; risePx: number }[];
  /** Id of the platform the player stands on, or null. */
  standingOn: number | null;
  /** Steps of the attempt the platforms have counted. */
  steps: number;
}

/** What the E2E test hooks read about an enemy (ADR 0010). */
export interface EnemySnapshot {
  id: number;
  type: LevelEnemy["type"];
  x: number;
  y: number;
  col: number;
  row: number;
  defeated: boolean;
}

interface Dying {
  elapsedMs: number;
  /** Centre of the player's frame where it died, world px. */
  x: number;
  y: number;
  /** Top of the frame on the screen, px. */
  screenTop: number;
}

/** What the E2E test hooks read (ADR 0010). */
export interface PlayerSnapshot {
  x: number;
  y: number;
  bottom: number;
  vx: number;
  vy: number;
  onGround: boolean;
  /** Opacity of the sprite (blinking, death effect). */
  alpha: number;
}

const NO_INPUT: CommandFrame = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  pausePressed: false,
};

/**
 * `?coluna=N` (pnpm dev): the cell above the highest solid tile of the column nearest `col`
 * with one and two free cells over it (no spike, no lava, which are not solid here).
 */
function groundNear(
  terrain: Phaser.Tilemaps.TilemapLayer,
  col: number,
): { col: number; row: number } | null {
  const width = terrain.layer.width;
  const target = Math.min(Math.max(col, 0), width - 1);
  for (let d = 0; d < width; d += 1) {
    for (const c of d === 0 ? [target] : [target + d, target - d]) {
      if (c < 0 || c >= width) continue;
      for (let row = 2; row < MAP_HEIGHT; row += 1) {
        const tile = terrain.getTileAt(c, row);
        if (tile === null) continue;
        if (!tile.collides) break;
        const free = (r: number): boolean => terrain.getTileAt(c, r) === null;
        if (free(row - 1) && free(row - 2)) return { col: c, row: row - 1 };
        break;
      }
    }
  }
  return null;
}

/** One attempt at a level: terrain, player, flag, pause and restart. */
export class LevelScene extends Phaser.Scene {
  #data!: LevelSceneData; // set in init(), before preload() and create()
  #background: Phaser.GameObjects.TileSprite[] = [];
  #player!: Player; // set in create()
  #movement: MovementState = initialMovement();
  #onGround = false;
  #flag!: Rect; // set in create()
  #status: LevelStatus = "loading";
  #attempt: AttemptState = initialAttempt();
  #pickups: Pickup[] = [];
  #springs: Spring[] = [];
  #enemies: EnemyEntry[] = [];
  /** Movers first, then fallers; `#platformBoxes` keeps their boxes in the same order. */
  #platforms: PlatformEntry[] = [];
  #platformBoxes: PlatformBox[] = [];
  /** Steps of the attempt for the platforms: they stop with the pause and the death effect. */
  #platformSteps = 0;
  /** Bottom of the body at the end of the step before (landing, ADR 0017). */
  #prevBottom = 0;
  #standingOn: number | null = null;
  readonly #ride: Ride = { landedOn: -1, feetY: 0, carryDx: 0 };
  #timedSpikes: TimedSpikeEntry[] = [];
  #dropSpikes: DropSpikeEntry[] = [];
  #fireballs: FireballEntry[] = [];
  readonly #dropShift = { x: 0, y: 0 };
  /** Kill boxes of the lava cells (plan 1h4b). */
  #lavaIndex = new ColumnIndex<Rect>([], (box) => box, 0);
  // Still things by column (plan 1g, decision 5): a step looks only where the player is.
  #spikeIndex = new ColumnIndex<Rect>([], (box) => box, 0);
  #pickupIndex = new ColumnIndex<Pickup>([], (pickup) => pickup.box, 0);
  #springIndex = new ColumnIndex<Spring>([], (spring) => spring.box, 0);
  // Reused every step, emptied by the queries: nothing is allocated when nothing is touched.
  readonly #nearSpikes: Rect[] = [];
  readonly #nearPickups: Pickup[] = [];
  readonly #nearSprings: Spring[] = [];
  readonly #touchedSpikes: Rect[] = [];
  readonly #itemContacts: ItemContact[] = [];
  readonly #enemyContacts: (EnemyContact & { box: Rect })[] = [];
  readonly #box: Rect = { left: 0, top: 0, right: 0, bottom: 0 };
  /** Test hook: enemies stand still (kept across restarts). */
  #enemiesFrozen = false;
  #mounts = 0;
  #hud!: Hud; // set in create()
  /** Test hook: the summary of the last completed attempt (kept across restarts). */
  #lastSummary: ScoreSummary | null = null;
  #dying: Dying | null = null;
  #wings!: Phaser.GameObjects.Image; // set in create()
  #halo!: Phaser.GameObjects.Graphics; // set in create()

  constructor() {
    super("level");
  }

  get status(): LevelStatus {
    return this.#status;
  }

  /** Goes up every time the scene starts (a new level or a restart); for the test hooks. */
  get mounts(): number {
    return this.#mounts;
  }

  get attempt(): number {
    return this.#data.attempt;
  }

  /** What the level file holds (spawns, spikes). */
  get levelInfo(): LevelData["info"] {
    return this.#data.level.info;
  }

  /** Hearts, coins and invulnerability of the current attempt. */
  get attemptState(): AttemptState {
    return this.#attempt;
  }

  /** The summary of the last time the flag was touched, or null. */
  get lastSummary(): ScoreSummary | null {
    return this.#lastSummary;
  }

  init(data: LevelSceneData): void {
    this.#mounts += 1;
    this.#data = data;
    this.#movement = initialMovement();
    this.#onGround = false;
    this.#status = "loading";
    this.#attempt = initialAttempt();
    this.#pickups = [];
    this.#springs = [];
    this.#enemies = [];
    this.#platforms = [];
    this.#platformBoxes = [];
    this.#platformSteps = 0;
    this.#standingOn = null;
    this.#timedSpikes = [];
    this.#dropSpikes = [];
    this.#fireballs = [];
    this.#box.left = this.#box.top = this.#box.right = this.#box.bottom = 0;
    this.#dying = null;
  }

  preload(): void {
    if (!this.textures.exists(TILES)) {
      this.load.spritesheet(TILES, tilesUrl, { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    }
    if (!this.textures.exists(BACKGROUNDS)) this.load.image(BACKGROUNDS, backgroundsUrl);
    if (!this.textures.exists(HAZARDS)) {
      this.load.spritesheet(HAZARDS, hazardsUrl, { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    }
    if (!this.textures.exists(CHARACTERS)) {
      this.load.spritesheet(CHARACTERS, charactersUrl, { frameWidth: 24, frameHeight: 24 });
    }
    // Only the sheet of this level's expansion, once; it stays cached (plan 1g3, decision 6).
    for (const { name } of this.#data.level.info.tilesets.slice(1)) {
      const url = EXPANSION_TEXTURES[name];
      if (url === undefined) throw new Error(`no texture for the tileset "${name}"`);
      const textureKey = `${TILES}-${name}`;
      if (!this.textures.exists(textureKey)) this.load.image(textureKey, url);
    }
  }

  create(): void {
    const { info, tiled } = this.#data.level;
    const key = `level-${info.levelNumber}`;
    if (!this.cache.tilemap.exists(key)) {
      this.cache.tilemap.add(key, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: tiled });
    }
    const map = this.make.tilemap({ key });
    const tilesets = info.tilesets.map(({ name }, i) => {
      const tileset = map.addTilesetImage(name, i === 0 ? TILES : `${TILES}-${name}`);
      if (!tileset) throw new Error(`tileset ${name} not found in level ${key}`);
      return tileset;
    });

    this.#createBackground(info.groundRow, info.theme);
    map.createLayer("decor", tilesets);
    const terrain = map.createLayer("terrain", tilesets);
    if (!terrain) throw new Error(`level ${key} has no terrain layer`);
    // Every terrain tile is solid on all four sides (plan 1c, decision 10), except the
    // spikes (plan 1d, decision 1). Phaser's tile index is the GID, not the local id.
    terrain.setCollisionByExclusion([-1, ...SPIKE_TILES.map(gidOf)]);
    this.#spikeIndex = new ColumnIndex(info.spikes.map(spikeBox), (box) => box, info.widthInTiles);
    // Lava (plan 1h4b): out of the layer (no drawing, no collision), drawn from its own sheet.
    for (const { col, row, surface } of info.lava) {
      terrain.removeTileAt(col, row);
      const frame = surface ? HAZARD_FRAMES.lavaSurface : HAZARD_FRAMES.lavaBody;
      this.add.image(col * TILE_SIZE, row * TILE_SIZE, HAZARDS, frame).setOrigin(0, 0);
    }
    this.#lavaIndex = new ColumnIndex(
      info.lava.map((cell) =>
        lavaBox(cell, cell.surface, { left: 0, top: 0, right: 0, bottom: 0 }),
      ),
      (box) => box,
      info.widthInTiles,
    );

    this.#flag = flagZone(info.flag);
    this.#createFlag(info.flag);
    this.#createItems(info.items);
    this.#pickupIndex = new ColumnIndex(this.#pickups, (pickup) => pickup.box, info.widthInTiles);
    this.#springIndex = new ColumnIndex(this.#springs, (spring) => spring.box, info.widthInTiles);
    this.#createEnemies(info.enemies);
    this.#createPlatforms(info.movers, info.fallers);
    this.#createSpikes(info.timedSpikes, info.dropSpikes);
    this.#createFireballs(info.fireballs);
    if (this.#data.showSecret && info.secret) {
      const { col, row } = cellOf(info.secret);
      this.add.image(col * TILE_SIZE, row * TILE_SIZE, TILES, SECRET_TILE).setOrigin(0, 0);
    }

    const width = info.widthInTiles * TILE_SIZE;
    const height = MAP_HEIGHT * TILE_SIZE;
    // Walls left, right and up; open at the bottom, where the player falls out (ADR 0006).
    this.physics.world.setBounds(0, 0, width, height, true, true, true, false);
    this.#wings = this.add
      .image(0, 0, TILES, WINGS_TILE)
      .setScale(WINGS_SCALE)
      .setOrigin(0.5, WINGS_ORIGIN_Y)
      .setVisible(false);
    const startCell =
      this.#data.startCol === null
        ? cellOf(info.start)
        : (groundNear(terrain, this.#data.startCol) ?? cellOf(info.start));
    this.#player = new Player(this, feetIn(startCell));
    this.#prevBottom = this.#player.body.bottom;
    this.physics.add.collider(this.#player, terrain);
    // Default depth on purpose: the angel passes under the HUD band on its way out.
    this.#halo = this.add.graphics().setVisible(false);
    this.#hud = new Hud(this, {
      tiles: TILES,
      levelWord: this.#data.levelWord,
      font: this.#data.font,
      colors: { band: this.#data.colors.hud, text: this.#data.colors.text },
    });
    this.#showHud();

    const camera = this.cameras.main;
    camera.setBounds(0, 0, width, height);
    camera.setRoundPixels(true);
    camera.startFollow(this.#player, true);

    const { bus, controls } = this.#data;
    // Kept here: by the time SHUTDOWN fires, the Arcade plugin has dropped its world.
    const world = this.physics.world;
    world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.#step, this);
    bus.on("resumeRequested", this.#resume);
    bus.on("restartRequested", this.#restartFromMenu);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.#step, this);
      bus.off("resumeRequested", this.#resume);
      bus.off("restartRequested", this.#restartFromMenu);
    });
    this.#status = "playing";
    controls.setEnabled(true);
    bus.emit("attemptStarted", { levelNumber: info.levelNumber, attempt: this.#data.attempt });
  }

  override update(): void {
    if (this.#status !== "dying") this.#player.show(this.#onGround);
    this.#showHud();
    const offset = Math.round(this.cameras.main.scrollX * BACKGROUND_SCROLL);
    for (const strip of this.#background) strip.tilePositionX = offset;
  }

  /** Stops the level (Esc/P, focus lost); ignored unless playing. */
  pauseLevel(): void {
    if (this.#status !== "playing") return;
    this.#status = "paused";
    this.#data.controls.setEnabled(false);
    this.scene.pause();
    // The HUD shows the same time and points as the pause line.
    this.#showHud();
    this.#data.bus.emit("paused", {
      levelNumber: this.#data.level.info.levelNumber,
      elapsedMs: this.#attempt.elapsedMs,
      points: runningPoints(this.#attempt.events),
    });
  }

  playerSnapshot(): PlayerSnapshot {
    const body = this.#player.body;
    return {
      x: body.center.x,
      y: body.center.y,
      bottom: body.bottom,
      vx: body.velocity.x,
      vy: body.velocity.y,
      onGround: this.#onGround,
      alpha: this.#player.alpha,
    };
  }

  /** Test hook: stands the player in a cell, still. */
  placePlayer(col: number, row: number): void {
    this.#player.placeFeet(feetIn({ col, row }));
    this.#prevBottom = this.#player.body.bottom;
    this.#movement = initialMovement();
    this.#onGround = false;
  }

  /** Test hook: where the platforms are and what the player stands on. */
  movingSnapshot(): MovingSnapshot {
    const movers: MovingSnapshot["movers"] = [];
    const fallers: MovingSnapshot["fallers"] = [];
    for (const { info, box, faller } of this.#platforms) {
      const { id, col, row, length } = info;
      if (info.travel > 0) {
        movers.push({ id, left: box.left, col: Math.round(box.left / TILE_SIZE), row, length });
      } else fallers.push({ id, col, row, state: faller.kind });
    }
    const timedSpikes = this.#timedSpikes.map(({ info, spike }) => ({
      id: info.id,
      col: info.col,
      row: info.row,
      state: spike.state,
      hurts: spike.hurts,
    }));
    const dropSpikes = this.#dropSpikes.map(({ info, state }) => ({
      id: info.id,
      col: info.col,
      row: info.row,
      state: state.kind,
    }));
    const fireballs = this.#fireballs.map(({ info, ball }) => ({
      id: info.id,
      col: info.col,
      row: info.row,
      state: ball.state,
      risePx: ball.risePx,
    }));
    return {
      movers,
      fallers,
      timedSpikes,
      dropSpikes,
      fireballs,
      standingOn: this.#standingOn,
      steps: this.#platformSteps,
    };
  }

  /** Test hook: the enemies of the level, alive or defeated. */
  enemySnapshots(): EnemySnapshot[] {
    return this.#enemies.map(({ info, patrol, defeatedMs }) => {
      const vertical = patrolAxis(info.type) === "y";
      const x = vertical ? info.x : patrol.pos;
      const y = vertical ? patrol.pos : info.y;
      return {
        id: info.id,
        type: info.type,
        x,
        y,
        col: Math.floor(x / TILE_SIZE),
        row: Math.floor(y / TILE_SIZE),
        defeated: defeatedMs !== null,
      };
    });
  }

  /** Test hook: stops or restarts the enemies' patrol. */
  freezeEnemies(frozen: boolean): void {
    this.#enemiesFrozen = frozen;
  }

  /** Test hook: stands the player 2 columns left of the flag. */
  goToFlag(): void {
    const { col, row } = cellOf(this.#data.level.info.flag);
    this.placePlayer(col - 2, row);
  }

  /** Runs after each Arcade step (see domain/physics.ts for the order). */
  #step(): void {
    if (this.#status === "loading") return;
    if (this.#status === "dying") {
      this.#stepDeath();
      return;
    }
    const body = this.#player.body;
    // The speed that moved the body in this step, before the control changes it (stomp).
    const movedVy = body.velocity.y;
    // Enemies move at the start of the step (ADR 0006), then the platforms (ADR 0017).
    this.#stepEnemies();
    this.#stepPlatforms();
    this.#onGround = body.blocked.down;
    // Only the first step of a frame resets the flags in Phaser; extra steps would keep
    // `blocked.down` from the step before and let the player jump twice.
    body.resetFlags();
    this.#land();

    const input = this.#status === "playing" ? this.#data.controls.commands.frame() : NO_INPUT;
    const control = stepMovement(
      this.#movement,
      { ...input, onGround: this.#onGround, vy: body.velocity.y },
      STEP_MS,
    );
    this.#apply(control);
    this.#stepSprings();

    if (this.#status !== "playing") return;
    if (isBelowMap(body.top)) {
      this.#die("fell");
      return;
    }
    const box = this.#box;
    box.left = body.left;
    box.top = body.top;
    box.right = body.right;
    box.bottom = body.bottom;
    // Lava kills, with hearts left or invulnerable, like a fall (plan 1h4b).
    for (const lava of this.#lavaIndex.query(box.left, box.right, this.#nearSpikes)) {
      if (overlaps(box, lava)) {
        this.#die("lava");
        return;
      }
    }
    const touchedSpikes = this.#touchedSpikes;
    touchedSpikes.length = 0;
    for (const spike of this.#spikeIndex.query(box.left, box.right, this.#nearSpikes)) {
      if (overlaps(box, spike)) touchedSpikes.push(spike);
    }
    // The moving spikes hurt like the fixed ones (ADR 0017).
    for (const timed of this.#timedSpikes) {
      if (timed.spike.hurts && overlaps(box, timed.box)) touchedSpikes.push(timed.box);
    }
    for (const drop of this.#dropSpikes) {
      if (drop.hurts && overlaps(box, drop.box)) touchedSpikes.push(drop.box);
    }
    for (const fire of this.#fireballs) {
      if (fire.ball.hurts && overlaps(box, fire.box)) touchedSpikes.push(fire.box);
    }
    const enemyContacts = this.#enemyContacts;
    enemyContacts.length = 0;
    for (const enemy of this.#enemies) {
      if (enemy.defeatedMs !== null || !overlaps(box, enemy.box)) continue;
      const { id, type } = enemy.info;
      const stomp = isStompable(type) && isStomp(box, movedVy, enemy.box);
      enemyContacts.push({ id, type, stomp, box: enemy.box });
    }
    const itemContacts = this.#itemContacts;
    itemContacts.length = 0;
    for (const pickup of this.#pickupIndex.query(box.left, box.right, this.#nearPickups)) {
      if (overlaps(box, pickup.box)) itemContacts.push(pickup.contact);
    }
    const result = stepAttempt(
      this.#attempt,
      {
        items: itemContacts,
        enemies: enemyContacts,
        hazard: touchedSpikes.length > 0,
        flag: overlaps(box, this.#flag),
      },
      STEP_MS,
    );
    this.#attempt = result.state;
    for (const item of result.collected) {
      this.#pickups.find((pickup) => pickup.contact.id === item.id)?.image.setVisible(false);
    }
    for (const defeated of result.defeated) {
      const enemy = this.#enemies.find((candidate) => candidate.info.id === defeated.id);
      if (enemy) enemy.defeatedMs = 0;
    }
    this.#player.setAlpha(invulnerabilityAlpha(this.#attempt, this.#data.reduceEffects()));

    if (result.outcome === "completed") {
      this.#complete();
      return;
    }
    if (result.outcome === "dead") {
      this.#die("hearts");
      return;
    }
    // Impulse of the step (ADR 0006): a push wins over the bounce, the bounce over a spring.
    if (result.hurt) {
      const center = (rect: Rect): number => (rect.left + rect.right) / 2;
      // Only on the step that hurts: the average centre of what hurt.
      let sum = 0;
      let count = 0;
      for (const spike of touchedSpikes) {
        sum += center(spike);
        count += 1;
      }
      for (const contact of enemyContacts) {
        if (contact.stomp) continue;
        sum += center(contact.box);
        count += 1;
      }
      const direction = knockbackDirection(center(box), sum / count, this.#player.facing);
      this.#apply(knockback(direction));
    } else if (result.stomped) {
      this.#apply(stompBounce(control.vx));
    }
    if (springLaunches(control.vy, result.hurt, result.stomped)) {
      const near = this.#springIndex.query(box.left, box.right, this.#nearSprings);
      const spring = near.find((candidate) => overlaps(box, candidate.box));
      if (spring) {
        this.#apply(springBounce(control.vx));
        spring.compressedMs = SPRING_COMPRESSED_MS;
        spring.image.setFrame(SPRING_TILES.compressed);
      }
    }
    if (input.pausePressed) this.pauseLevel();
  }

  /** Landing and riding (ADR 0017): the domain decides, the body is moved here. */
  #land(): void {
    const body = this.#player.body;
    this.#standingOn = null;
    if (this.#status !== "playing") return;
    const landed = ride(
      {
        prevBottom: this.#prevBottom,
        left: body.left,
        right: body.right,
        bottom: body.bottom,
        vy: body.velocity.y,
        onTerrain: this.#onGround,
      },
      this.#platformBoxes,
      this.#ride,
    );
    if (landed) {
      const platform = this.#platforms[this.#ride.landedOn] as PlatformEntry; // index of a box
      if (platform.info.travel === 0) platform.faller = fallerLanded(platform.faller);
      if (!this.#onGround) {
        body.position.x += this.#ride.carryDx;
        body.position.y += this.#ride.feetY - body.bottom;
        body.updateCenter();
        body.velocity.y = 0;
        this.#onGround = true;
      }
      this.#standingOn = platform.info.id;
    }
    this.#prevBottom = body.bottom;
  }

  /** One step of the platforms while playing; their images follow. */
  #stepPlatforms(): void {
    if (this.#status !== "playing") return;
    this.#platformSteps += 1;
    const reduceEffects = this.#data.reduceEffects();
    for (const platform of this.#platforms) {
      const { info, box, images } = platform;
      if (info.travel > 0) {
        const left = moverX(platform.spec, this.#platformSteps);
        box.dx = left - box.left;
        box.left = left;
        box.right = left + info.length * TILE_SIZE;
        for (let i = 0; i < images.length; i += 1) {
          (images[i] as Phaser.GameObjects.Image).setX(left + i * TILE_SIZE); // i < length
        }
        continue;
      }
      platform.faller = fallerStep(platform.faller);
      box.solid = fallerSolid(platform.faller);
      const x = info.col * TILE_SIZE + fallerShake(platform.faller, reduceEffects);
      const y = info.row * TILE_SIZE + fallerDrop(platform.faller);
      const visible = y < MAP_HEIGHT * TILE_SIZE;
      for (let i = 0; i < images.length; i += 1) {
        (images[i] as Phaser.GameObjects.Image) // i < length
          .setPosition(x + i * TILE_SIZE, y)
          .setVisible(visible);
      }
    }
    this.#stepSpikes(reduceEffects);
  }

  /**
   * One step of the moving spikes (ADR 0017), after the platforms' count: the cycle of each
   * `spike-timed`; each `spike-drop` set off by the player's box of the step before.
   */
  #stepSpikes(reduceEffects: boolean): void {
    const steps = this.#platformSteps;
    for (const timed of this.#timedSpikes) {
      const { info, spike, image, box } = timed;
      spikeAt(info.phase, steps, spike);
      timedSpikeBox(info, spike.visiblePx, box);
      // Cut to the cell: the drawing sinks into it by what is not shown.
      const sunk = SPIKE_HEIGHT - spike.visiblePx;
      const warning = spike.state === "lowered" && spike.visiblePx > 0;
      const shake = warning && !reduceEffects ? (Math.floor(steps / 2) % 2 === 0 ? 1 : -1) : 0;
      image
        .setPosition(info.col * TILE_SIZE + shake, info.row * TILE_SIZE + sunk)
        .setCrop(0, 0, TILE_SIZE, TILE_SIZE - sunk);
    }
    for (const fire of this.#fireballs) {
      const { info, ball, image, box } = fire;
      fireballAt(info.phase, steps, ball);
      fireballBox(info, ball.risePx, box);
      // The top of the flame is `risePx` over the lava; upside down on the way down.
      const surface = (info.row + 1) * TILE_SIZE;
      image
        .setPosition(info.col * TILE_SIZE, surface - ball.risePx - FIREBALL_FRAME_TOP)
        .setFlipY(ball.state === "falling")
        .setVisible(ball.state !== "hidden");
    }
    const body = this.#box;
    for (const drop of this.#dropSpikes) {
      const { info } = drop;
      dropStep(info, drop.state, dropTriggered(info, body));
      drop.hurts = dropBox(info, drop.state, drop.box);
      const shift = dropOffset(drop.state, reduceEffects, this.#dropShift);
      drop.image
        .setPosition(info.col * TILE_SIZE + shift.x, info.row * TILE_SIZE + shift.y)
        .setVisible(drop.state.kind !== "gone");
    }
  }

  #apply(step: MovementStep): void {
    this.#movement = step.state;
    this.#player.body.setVelocity(step.vx, step.vy);
  }

  #stepSprings(): void {
    for (const spring of this.#springs) {
      if (spring.compressedMs <= 0) continue;
      spring.compressedMs -= STEP_MS;
      if (spring.compressedMs < 1e-6) {
        spring.compressedMs = 0;
        spring.image.setFrame(SPRING_TILES.extended);
      }
    }
  }

  /** Patrol of the live enemies while playing; the defeat effect of the others. */
  #stepEnemies(): void {
    const reduceEffects = this.#data.reduceEffects();
    for (const enemy of this.#enemies) {
      if (enemy.defeatedMs !== null) {
        if (!enemy.sprite.visible) continue;
        enemy.defeatedMs += STEP_MS;
        if (defeatFinished(enemy.defeatedMs, reduceEffects)) enemy.sprite.setVisible(false);
        else enemy.sprite.showDefeat(defeatPose(enemy.defeatedMs, reduceEffects));
        continue;
      }
      if (this.#status !== "playing" || this.#enemiesFrozen) continue;
      const { type, range, x, y } = enemy.info;
      enemy.patrol = stepPatrol(enemy.patrol, range, ENEMY_SPEED[type], STEP_MS);
      const pos = enemy.patrol.pos;
      if (patrolAxis(type) === "y") {
        enemy.box = enemyBox(type, x, pos);
        enemy.sprite.place(pos, enemy.patrol.direction, x);
      } else {
        enemy.box = enemyBox(type, pos, y);
        enemy.sprite.place(pos, enemy.patrol.direction);
      }
    }
  }

  /** Death by 0 hearts, a fall or lava (ADR 0006, ADR 0014): the angel, then a restart. */
  #die(reason: "fell" | "hearts" | "lava"): void {
    const fell = reason === "fell";
    this.#status = "dying";
    this.#data.controls.setEnabled(false);
    this.#data.bus.emit("attemptLost", {
      levelNumber: this.#data.level.info.levelNumber,
      reason,
    });
    const body = this.#player.body;
    body.stop();
    body.enable = false;
    const camera = this.cameras.main;
    camera.stopFollow();
    const half = PLAYER_BODY.frameSize / 2;
    // A fall rises from the bottom edge of the screen, in the column it fell.
    const y = fell ? camera.scrollY + GAME_HEIGHT - half : this.#player.y;
    // Whole pixels: positions set by hand are not rounded by the camera.
    const x = Math.round(this.#player.x);
    const top = Math.round(y);
    this.#dying = { elapsedMs: 0, x, y: top, screenTop: Math.round(top - half - camera.scrollY) };
    this.#player.freeze();
    this.#wings.setVisible(true);
    this.#halo
      .clear()
      .lineStyle(HALO.line, this.#data.colors.halo)
      .strokeEllipse(0, 0, HALO.width, HALO.height)
      .setVisible(true);
    this.#showDeath();
  }

  #stepDeath(): void {
    const dying = this.#dying;
    if (!dying) return;
    dying.elapsedMs += STEP_MS;
    if (deathFinished(dying.elapsedMs, dying.screenTop, this.#data.reduceEffects())) {
      this.#restart();
      return;
    }
    this.#showDeath();
  }

  #showDeath(): void {
    const dying = this.#dying;
    if (!dying) return;
    const pose = deathPose(dying.elapsedMs, this.#data.reduceEffects());
    const x = dying.x + pose.dx;
    const y = dying.y + pose.dy;
    this.#player.setPosition(x, y).setAlpha(pose.alpha);
    this.#wings
      .setPosition(x, y - WINGS_RISE - (pose.wingsUp ? WINGS_FLAP_PX : 0))
      .setAlpha(pose.alpha);
    this.#halo.setPosition(x, y - PLAYER_BODY.frameSize / 2 - HALO.above).setAlpha(pose.alpha);
  }

  #complete(): void {
    this.#status = "completed";
    this.#data.controls.setEnabled(false);
    this.#player.body.setVelocityX(0);
    const { info } = this.#data.level;
    const summary = scoreSummary(this.#attempt.events, info, this.#attempt.elapsedMs);
    this.#lastSummary = summary;
    this.#showHud();
    this.#data.bus.emit("levelCompleted", { levelNumber: info.levelNumber, summary });
  }

  readonly #resume = (): void => {
    if (this.#status !== "paused") return;
    this.#status = "playing";
    this.scene.resume();
    this.#data.controls.setEnabled(true);
  };

  readonly #restartFromMenu = (): void => {
    if (this.#status === "completed") this.#restart();
  };

  #restart(): void {
    this.#status = "loading";
    this.#data.controls.setEnabled(false);
    this.scene.restart({ ...this.#data, attempt: this.#data.attempt + 1 });
  }

  #createItems(items: readonly LevelItem[]): void {
    for (const item of items) {
      const cell = cellOf(item);
      const x = cell.col * TILE_SIZE;
      const y = cell.row * TILE_SIZE;
      if (item.type === "spring") {
        const image = this.add.image(x, y, TILES, SPRING_TILES.extended).setOrigin(0, 0);
        this.#springs.push({ box: springBox(cell), image, compressedMs: 0 });
        continue;
      }
      const frame = item.type === "coin" ? COIN_TILE : HEART_TILES.full;
      this.#pickups.push({
        contact: { id: item.id, type: item.type },
        box: itemBox(cell),
        image: this.add.image(x, y, TILES, frame).setOrigin(0, 0),
      });
    }
  }

  #createEnemies(enemies: readonly LevelEnemy[]): void {
    this.#enemies = enemies.map((info) => {
      const vertical = patrolAxis(info.type) === "y";
      const patrol = initialPatrol(info.range, vertical ? info.y : info.x);
      // The frames of the level's theme (ADR 0015).
      const sprite = new Enemy(this, this.#data.level.info.theme, info.type, patrol.pos, info.row);
      sprite.place(patrol.pos, patrol.direction, info.x);
      return {
        info,
        patrol,
        box: vertical
          ? enemyBox(info.type, info.x, patrol.pos)
          : enemyBox(info.type, patrol.pos, info.y),
        sprite,
        defeatedMs: null,
      };
    });
  }

  #createPlatforms(movers: readonly LevelPlatform[], fallers: readonly LevelPlatform[]): void {
    const create = (info: LevelPlatform, tiles: readonly [number, number, number]): void => {
      const left = info.col * TILE_SIZE;
      const top = info.row * TILE_SIZE;
      const images = platformFrames(tiles, info.length).map((frame, i) =>
        this.add.image(left + i * TILE_SIZE, top, TILES, frame).setOrigin(0, 0),
      );
      const box = { left, right: left + info.length * TILE_SIZE, top, dx: 0, solid: true };
      const spec = { left, travel: info.travel };
      this.#platforms.push({ info, spec, images, box, faller: FALLER_IDLE });
      this.#platformBoxes.push(box);
    };
    for (const info of movers) create(info, PLATFORM_TILES.mover);
    for (const info of fallers) create(info, PLATFORM_TILES.faller);
  }

  #createSpikes(timed: readonly LevelTimedSpike[], drops: readonly LevelDropSpike[]): void {
    const frame = SPIKE_TILES[0];
    for (const info of timed) {
      const image = this.add.image(info.col * TILE_SIZE, info.row * TILE_SIZE, TILES, frame);
      const entry: TimedSpikeEntry = {
        info,
        image: image.setOrigin(0, 0),
        spike: { state: "raised", visiblePx: SPIKE_HEIGHT, hurts: true },
        box: { left: 0, top: 0, right: 0, bottom: 0 },
      };
      spikeAt(info.phase, 0, entry.spike);
      timedSpikeBox(info, entry.spike.visiblePx, entry.box);
      const sunk = SPIKE_HEIGHT - entry.spike.visiblePx;
      image.setY(info.row * TILE_SIZE + sunk).setCrop(0, 0, TILE_SIZE, TILE_SIZE - sunk);
      this.#timedSpikes.push(entry);
    }
    for (const info of drops) {
      // The fixed spike upside down, hanging from the block above (ADR 0017).
      const image = this.add
        .image(info.col * TILE_SIZE, info.row * TILE_SIZE, TILES, frame)
        .setOrigin(0, 0)
        .setFlipY(true);
      const box = { left: 0, top: 0, right: 0, bottom: 0 };
      const state = dropArmed();
      this.#dropSpikes.push({ info, image, state, box, hurts: dropBox(info, state, box) });
    }
  }

  #createFireballs(fireballs: readonly LevelTimedSpike[]): void {
    for (const info of fireballs) {
      const image = this.add
        .image(0, 0, HAZARDS, HAZARD_FRAMES.fireball)
        .setOrigin(0, 0)
        .setVisible(false);
      const ball: Fireball = { state: "hidden", risePx: 0, hurts: false };
      fireballAt(info.phase, 0, ball);
      const box = fireballBox(info, ball.risePx, { left: 0, top: 0, right: 0, bottom: 0 });
      this.#fireballs.push({ info, image, ball, box });
    }
  }

  #showHud(): void {
    this.#hud.update(hudFields(this.#attempt, this.#data.level.info.levelNumber));
  }

  #createFlag(point: { x: number; y: number }): void {
    const { col, row } = cellOf(point);
    const x = col * TILE_SIZE;
    const y = row * TILE_SIZE;
    this.add.image(x, y, TILES, FLAG_TILES.pole).setOrigin(0, 0);
    if (!this.anims.exists(FLAG_WAVE)) {
      this.anims.create({
        key: FLAG_WAVE,
        frames: this.anims.generateFrameNumbers(TILES, { frames: [...FLAG_TILES.cloth] }),
        frameRate: FLAG_FPS,
        repeat: -1,
      });
    }
    this.add
      .sprite(x, y - TILE_SIZE, TILES, FLAG_TILES.cloth[0])
      .setOrigin(0, 0)
      .play(FLAG_WAVE);
  }

  #createBackground(groundRow: number, theme: Theme): void {
    const sheet = this.textures.get(BACKGROUNDS).getSourceImage();
    if (!(sheet instanceof HTMLImageElement)) throw new Error("background sheet is not an image");
    const look = themeLook(theme);
    const { skyHeight, strips } = backgroundStrips(groundRow);
    this.add.rectangle(0, 0, GAME_WIDTH, skyHeight, look.sky).setOrigin(0, 0).setScrollFactor(0);
    this.#background = strips.map((strip) => {
      // A texture of its own per look and strip: a tile sprite of a frame inside the sheet
      // samples the neighbouring rows at its edges and shows seams; the key carries the
      // look, or a level opened after another would keep the previous theme's strip.
      const textureKey = `${BACKGROUNDS}-${theme}-${strip.frame}`;
      if (!this.textures.exists(textureKey)) {
        const texture = this.textures.createCanvas(textureKey, look.strip.width, BAND_HEIGHT);
        if (!texture) throw new Error(`could not create texture ${textureKey}`);
        paintStrip(texture.context, sheet, look, strip.sheetY);
        texture.refresh();
      }
      return this.add
        .tileSprite(0, strip.y, GAME_WIDTH, strip.height, textureKey)
        .setOrigin(0, 0)
        .setScrollFactor(0);
    });
  }
}
