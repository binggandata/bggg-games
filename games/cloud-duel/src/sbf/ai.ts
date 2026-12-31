import type { ActionName, FighterId, InputFrame, PlayerSlot } from "./contracts";
import type { FighterSnapshot, GameSnapshot, PlatformSnapshot } from "./engine";
import { GROUND_RELEASE_BRAKE_MULTIPLIER, MIN_FULL_HOP_RISE, SHORT_HOP_RELEASE_GRACE_FRAMES } from "./engine";
import { stageSurfaceYAt } from "./stages";
import { getFighterDefinition } from "./roster";

export interface AIDifficulty {
  reactionFrames: [number, number];
  mistakeChance: number;
  defendChance: number;
  grabChance: number;
  specialChance: number;
  edgeGuardChance: number;
}

export const AI_DIFFICULTIES: Readonly<Record<1 | 2 | 3, AIDifficulty>> = {
  1: {
    reactionFrames: [18, 30],
    mistakeChance: 0.3,
    defendChance: 0.08,
    grabChance: 0.08,
    specialChance: 0.18,
    edgeGuardChance: 0.05,
  },
  2: {
    reactionFrames: [8, 14],
    mistakeChance: 0.13,
    defendChance: 0.32,
    grabChance: 0.18,
    specialChance: 0.28,
    edgeGuardChance: 0.3,
  },
  3: {
    reactionFrames: [3, 6],
    mistakeChance: 0.035,
    defendChance: 0.58,
    grabChance: 0.25,
    specialChance: 0.36,
    edgeGuardChance: 0.62,
  },
};

interface Intent {
  direction: { x: number; y: number };
  action: Exclude<ActionName, "pause"> | null;
  flickDirection: boolean;
  shieldFrames: number;
}

class AIRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x6d2b79f5;
  }

  next(): number {
    this.state = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    this.state ^= this.state + Math.imul(this.state ^ (this.state >>> 7), 61 | this.state);
    return ((this.state ^ (this.state >>> 14)) >>> 0) / 4_294_967_296;
  }
}

const clampAxis = (value: number): number => Math.max(-1, Math.min(1, value));

const directionActions = (direction: { x: number; y: number }): Set<ActionName> => {
  const held = new Set<ActionName>();
  if (direction.x < -0.2) held.add("left");
  if (direction.x > 0.2) held.add("right");
  if (direction.y < -0.35) held.add("down");
  if (direction.y > 0.35) held.add("up");
  return held;
};

const actionForDirection = (
  direction: { x: number; y: number },
): "left" | "right" | "up" | "down" | null => {
  if (Math.abs(direction.y) > Math.abs(direction.x) && Math.abs(direction.y) > 0.35) {
    return direction.y > 0 ? "up" : "down";
  }
  if (Math.abs(direction.x) > 0.2) return direction.x > 0 ? "right" : "left";
  return null;
};

export const projectileSpecialDirectionForFighter = (
  fighter: FighterId,
  toward: number,
): { x: number; y: number } | null => {
  const attacks = getFighterDefinition(fighter).attacks;
  if (attacks["neutral-special"].projectile) return { x: 0, y: 0 };
  if (attacks["side-special"].projectile) return { x: Math.sign(toward) || 1, y: 0 };
  if (attacks["up-special"].projectile) return { x: 0, y: 1 };
  if (attacks["down-special"].projectile) return { x: 0, y: -1 };
  return null;
};

const foot = (f: FighterSnapshot): number => f.position.y - f.size.height / 2;
const surface = (p: PlatformSnapshot): number => stageSurfaceYAt(p, p.x);
const inset = (p: PlatformSnapshot, x: number, margin = 48): number => {
  const half = Math.max(0, p.width / 2 - margin);
  return Math.max(p.x - half, Math.min(x, p.x + half));
};

function support(snapshot: GameSnapshot, f: FighterSnapshot): PlatformSnapshot | undefined {
  if (!f.grounded) return;
  return snapshot.stage.platforms.find(p =>
    Math.abs(p.x - f.position.x) <= p.width / 2 + f.size.width * 0.3 &&
    Math.abs(stageSurfaceYAt(p, f.position.x) - foot(f)) < 5);
}

// Air drift has inertia. Start braking before the feet reach the landing point.
function steer(self: FighterSnapshot, x: number): number {
  const def = getFighterDefinition(self.fighter);
  const vx = self.velocity.x;
  const stop = vx * Math.abs(vx) / (2 * def.airAcceleration);
  return clampAxis((x - self.position.x - stop) / 41);
}

interface Crossing {
  from: PlatformSnapshot;
  to: PlatformSnapshot;
  target: PlayerSlot;
  x: number;
  kind: "drop" | "rise" | "hop";
  launched: number | null;
  airborne: boolean;
  doubleJump: boolean;
}

export class CpuController {
  readonly slot: PlayerSlot;
  readonly level: 1 | 2 | 3;

  private random: AIRandom;
  private previousHeld = new Set<ActionName>();
  private nextDecisionFrame = 0;
  private crossing: Crossing | null = null;
  private recoveryReady = 0;
  private lastTarget: PlayerSlot | null = null;
  private switchUntilFrame = 0;
  private shieldUntilFrame = 0;
  private intent: Intent = {
    direction: { x: 0, y: 0 },
    action: null,
    flickDirection: false,
    shieldFrames: 0,
  };

  constructor(slot: PlayerSlot, level: 1 | 2 | 3, seed = 0xa11ce) {
    this.slot = slot;
    this.level = level;
    this.random = new AIRandom(seed + slot * 97 + level * 7_919);
  }

  next(snapshot: GameSnapshot): InputFrame {
    if (snapshot.phase !== "playing") return this.buildFrame({ x: 0, y: 0 }, null, false);
    const self = snapshot.fighters[this.slot];
    const main = snapshot.stage.platforms.find(p => p.id === "main")!;
    const edge = main.width / 2;
    const { frame } = snapshot;
    if (!self.stocks || self.state === "ko" || self.state === "victory" || self.state === "respawn") {
      this.crossing = null;
      this.shieldUntilFrame = this.nextDecisionFrame = 0;
      return this.buildFrame({ x: 0, y: 0 }, null, false);
    }
    if (self.state === "ledge" || self.state === "hitstun" || self.state === "grabbed") {
      this.crossing = null;
      this.shieldUntilFrame = this.nextDecisionFrame = 0;
      const inward = self.position.x > 0 ? -1 : 1;
      if (self.state === "ledge") {
        // A continuously held inward direction does not climb a newly caught ledge.
        return this.buildFrame({ x: inward, y: 0 }, "shield", false);
      }
      return this.buildFrame({ x: inward * 0.85, y: self.velocity.y < 0 ? 0.65 : -0.15 }, null, false);
    }
    for (const event of snapshot.events) {
      if (event.type === "hit" && event.slot === this.slot && event.target != null) {
        this.lastTarget = event.target;
        this.switchUntilFrame = frame + (this.level === 1 ? 106 : 58);
      }
    }
    const floor = support(snapshot, self);
    // Refresh the approach on the normal decision cadence when targets move
    // or someone closer intervenes. Once airborne, finish the landing first.
    if (this.crossing && this.crossing.launched === null && frame >= this.nextDecisionFrame) {
      this.crossing = null;
    }
    if (this.crossing) {
      const movement = this.cross(snapshot, self);
      if (movement) return movement;
    }
    if (!self.grounded && (Math.abs(self.position.x) > edge || foot(self) < -10)) {
      this.shieldUntilFrame = this.nextDecisionFrame = 0;
      return this.recover(snapshot, self, main);
    }

    let action: Intent["action"] = null;
    let flickDirection = false;
    if (snapshot.frame >= this.nextDecisionFrame) {
      // Re-evaluate threats at the bot's normal reaction cadence. A nearer
      // active fighter is preferable to chasing an invulnerable respawn.
      let opponent: FighterSnapshot | undefined;
      let bestDistance = Infinity;
      for (const candidate of snapshot.fighters) {
        if (candidate === self || !candidate.stocks || candidate.state === "ko") continue;
        const distance = Math.hypot(
          self.position.x - candidate.position.x,
          self.position.y - candidate.position.y,
        ) + (candidate.invulnerableFrames > 0 ? 550 : 0) - (candidate.currentMove ? 40 : 0)
          + (candidate.slot === this.lastTarget && frame < this.switchUntilFrame ? 205 : 0);
        if (distance < bestDistance) {
          opponent = candidate;
          bestDistance = distance;
        }
      }
      if (!opponent) return this.buildFrame({ x: 0, y: 0 }, null, false);
      const [minimum, maximum] = AI_DIFFICULTIES[this.level].reactionFrames;
      this.nextDecisionFrame =
        snapshot.frame + minimum + Math.floor(this.random.next() * (maximum - minimum + 1));
      const targetFloor = support(snapshot, opponent);
      if (floor && targetFloor && floor !== targetFloor && !self.currentMove &&
          self.state !== "dodge" && self.grabTarget === null) {
        this.crossing = this.planCrossing(floor, targetFloor, main, opponent);
        this.shieldUntilFrame = 0;
        const movement = this.cross(snapshot, self);
        if (movement) return movement;
      }
      this.intent = this.chooseIntent(self, opponent, edge);
      if (this.intent.shieldFrames > 0) {
        this.shieldUntilFrame = snapshot.frame + this.intent.shieldFrames;
      }
      action = this.intent.action;
      flickDirection = this.intent.flickDirection;
    }

    if (snapshot.frame < this.shieldUntilFrame) action = "shield";
    // Re-evaluate braking each tick even at the easiest reaction cadence.
    const d = this.intent.direction;
    if (floor && d.x) {
      const remaining = floor.width / 2 - Math.sign(d.x) * (self.position.x - floor.x);
      const brake = getFighterDefinition(self.fighter).traction * GROUND_RELEASE_BRAKE_MULTIPLIER;
      if (remaining < 16 + self.velocity.x ** 2 / (2 * brake)) {
        return this.buildFrame({ x: 0, y: d.y }, action, false);
      }
    }
    return this.buildFrame(d, action, flickDirection);
  }

  reset(seed = 0xa11ce): void {
    this.random = new AIRandom(seed + this.slot * 97 + this.level * 7_919);
    this.previousHeld.clear();
    this.crossing = null;
    this.lastTarget = null;
    this.switchUntilFrame = this.recoveryReady = 0;
    this.nextDecisionFrame = 0;
    this.shieldUntilFrame = 0;
    this.intent = {
      direction: { x: 0, y: 0 },
      action: null,
      flickDirection: false,
      shieldFrames: 0,
    };
  }

  private chooseIntent(
    self: FighterSnapshot,
    opponent: FighterSnapshot,
    edge: number,
  ): Intent {
    const difficulty = AI_DIFFICULTIES[this.level];
    const dx = opponent.position.x - self.position.x;
    const dy = opponent.position.y - self.position.y;
    const horizontalDistance = Math.abs(dx);
    const distance = Math.hypot(dx, dy);
    const toward = dx === 0 ? self.facing : Math.sign(dx);
    const opponentThreatening =
      opponent.currentMove !== null &&
      distance < (this.level === 3 ? 185 : 140) &&
      opponent.hitstunFrames === 0;

    if (this.random.next() < difficulty.mistakeChance) {
      return {
        direction: { x: this.random.next() < 0.5 ? -toward : 0, y: 0 },
        action: null,
        flickDirection: false,
        shieldFrames: 0,
      };
    }

    if (opponentThreatening && this.random.next() < difficulty.defendChance) {
      const dodge = this.level === 3 && this.random.next() < 0.44;
      return {
        direction: dodge ? { x: -toward, y: self.grounded ? 0 : 0.35 } : { x: 0, y: 0 },
        action: "shield",
        flickDirection: dodge,
        shieldFrames: dodge ? 1 : 9 + this.level * 3,
      };
    }

    // Leave space for the returning fighter. Don't sprint in place against
    // the safety margin while an opponent is still falling far offstage.
    const outside = !opponent.grounded && Math.abs(opponent.position.x) > edge;
    if (outside && self.grounded && Math.abs(foot(self)) < 10 &&
        Math.abs(self.position.x) > edge - 55 && distance > 215) {
      return {
        direction: { x: -Math.sign(self.position.x), y: 0 },
        action: null,
        flickDirection: false,
        shieldFrames: 0,
      };
    }
    const opponentOffstage = outside && opponent.position.y < 90;
    if (
      opponentOffstage &&
      self.grounded && Math.abs(foot(self)) < 10 &&
      this.random.next() < difficulty.edgeGuardChance
    ) {
      const edgeX = Math.sign(opponent.position.x) * (edge - 35);
      const edgeDelta = edgeX - self.position.x;
      if (Math.abs(edgeDelta) > 65) {
        return {
          direction: { x: Math.sign(edgeDelta), y: 0 },
          action: null,
          flickDirection: false,
          shieldFrames: 0,
        };
      }
      return {
        direction: { x: toward, y: -0.75 },
        action: this.random.next() < 0.5 ? "attack" : "special",
        flickDirection: true,
        shieldFrames: 0,
      };
    }

    if (distance < 82) {
      if (this.random.next() < difficulty.grabChance && opponent.invulnerableFrames === 0) {
        return {
          direction: { x: toward, y: 0 },
          action: "grab",
          flickDirection: false,
          shieldFrames: 0,
        };
      }
      const vertical = dy > 42 ? 0.8 : dy < -38 ? -0.8 : 0;
      const useSmash = this.level >= 2 && opponent.percent > 82 && this.random.next() < 0.5;
      return {
        direction: { x: vertical === 0 ? toward : 0, y: vertical },
        action: "attack",
        flickDirection: useSmash,
        shieldFrames: 0,
      };
    }

    if (distance < 190) {
      if (!self.grounded && Math.abs(dy) < 115) {
        return {
          direction: { x: toward, y: dy > 45 ? 0.75 : dy < -50 ? -0.75 : 0 },
          action: "attack",
          flickDirection: false,
          shieldFrames: 0,
        };
      }
      if (Math.abs(dy) < 80 && this.random.next() < difficulty.specialChance) {
        return {
          direction: { x: toward, y: 0 },
          action: "special",
          flickDirection: false,
          shieldFrames: 0,
        };
      }
      return {
        direction: { x: toward, y: 0 },
        action: "attack",
        flickDirection: this.level === 3 && opponent.percent > 100,
        shieldFrames: 0,
      };
    }

    const rangedSpecialDirection = projectileSpecialDirectionForFighter(self.fighter, toward);
    if (
      rangedSpecialDirection &&
      horizontalDistance < 620 && Math.abs(dy) < 90 && self.facing === toward &&
      this.random.next() < difficulty.specialChance
    ) {
      return {
        direction: rangedSpecialDirection,
        action: "special",
        flickDirection: false,
        shieldFrames: 0,
      };
    }

    return {
      direction: { x: toward, y: 0 },
      action: null,
      flickDirection: false,
      shieldFrames: 0,
    };
  }

  private planCrossing(
    from: PlatformSnapshot, to: PlatformSnapshot, main: PlatformSnapshot, opponent: FighterSnapshot,
  ): Crossing {
    const h = surface(from), goal = surface(to);
    // A fighter below the deck must clear its solid wall before climbing higher.
    // Use the deck as a waypoint for large gaps or descending between disjoint tiers.
    const gap = Math.abs(from.x - to.x) - (from.width + to.width) / 2;
    if (h < surface(main) || (from !== main &&
        (goal < surface(main) || gap > 100 || (goal < h && gap > -90)))) to = main;
    const dy = surface(to) - h;
    const kind = dy > 45 ? "rise" : dy < -45 && from.kind === "platform" ? "drop" : "hop";
    const x = to === main && from !== main
      ? inset(main, from.x) : inset(to, opponent.position.x, 62);
    return { from, to, x, target: opponent.slot, kind, launched: null, airborne: false, doubleJump: false };
  }

  private cross(snapshot: GameSnapshot, self: FighterSnapshot): InputFrame | null {
    const c = this.crossing!;
    const { frame } = snapshot;
    const opponent = snapshot.fighters[c.target];
    const dx = c.x - self.position.x;
    if (!self.grounded) c.airborne = true;
    if ((c.airborne && self.grounded) ||
        (c.launched === null && (!opponent.stocks || !opponent.grounded)) ||
        (c.launched !== null && frame - c.launched > (c.airborne ? 86 : 10))) {
      this.crossing = null;
      this.nextDecisionFrame = 0;
      return null;
    }
    const rise = surface(c.to) - surface(c.from);
    if (c.launched === null) {
      const startX = c.kind === "drop"
        ? inset(c.from, c.x, 38) : inset(c.from, c.x, 65);
      const reach = c.kind === "drop" ? 52 : rise > MIN_FULL_HOP_RISE ? 185 : 107;
      const gap = startX - self.position.x;
      if (Math.abs(gap) > 24 && Math.abs(dx) > reach) {
        return this.buildFrame({ x: Math.sign(gap), y: 0 }, null, false);
      }
      c.launched = frame;
    }
    const elapsed = frame - c.launched;
    const x = steer(self, c.x);
    if (c.kind === "drop") {
      // Release down early enough to let the engine's pass-through timer expire.
      const fall = foot(self) - surface(c.to);
      return this.buildFrame({ x, y: fall > 113 || !c.airborne ? -1 : 0 }, null, false);
    }
    if (elapsed === 0) return this.buildFrame({ x, y: 0 }, "jump", false);
    const hold = getFighterDefinition(self.fighter).jumpSquatFrames + SHORT_HOP_RELEASE_GRACE_FRAMES;
    if (c.kind === "rise" && elapsed <= hold) {
      // Holding (not pressing again) during jump squat prevents a short hop
      // and avoids buffering an unintended second jump.
      return this.buildFrame({ x, y: 0 }, null, false, true);
    }
    if (!c.doubleJump && self.jumpsRemaining && c.airborne && self.velocity.y <= 44 &&
        foot(self) < surface(c.to) - 3) {
      c.doubleJump = true;
      return this.buildFrame({ x, y: 0 }, "jump", false);
    }
    return this.buildFrame({ x, y: 0 }, null, false);
  }

  private recover(snapshot: GameSnapshot, self: FighterSnapshot, main: PlatformSnapshot): InputFrame {
    const def = getFighterDefinition(self.fighter);
    const { x } = self.position;
    const y = foot(self);
    // Look for a surface we can actually drift to before crossing its height.
    // A perfectly safe landing on a low shelf must not spend an up-special.
    for (const p of snapshot.stage.platforms) {
      const height = y - surface(p);
      if (height < 0) continue;
      const vy = self.velocity.y;
      const seconds = (vy + Math.sqrt(vy * vy + 2 * def.gravity * height)) / def.gravity;
      const target = inset(p, x);
      if (Math.abs(target - x) > seconds * def.airSpeed * 0.72 + 32 &&
          Math.abs(x - p.x) > p.width / 2 - 8) continue;
      return this.buildFrame({ x: steer(self, target), y: 0 }, null, false);
    }
    const inward = Math.sign(main.x - x) || 1;
    const canAct = snapshot.frame >= this.recoveryReady && !self.currentMove && self.velocity.y < 85;
    if (canAct) {
      this.recoveryReady = snapshot.frame + (this.level === 1 ? 15 : 9);
      if (self.jumpsRemaining > 0) return this.buildFrame({ x: inward, y: 0 }, "jump", false);
      if (def.attacks["up-special"].movement || def.attacks["up-special"].specialMovement)
        return this.buildFrame({ x: inward * 0.65, y: 1 }, "special", true);
    }
    return this.buildFrame({ x: inward, y: 0 }, null, false);
  }

  private buildFrame(
    rawDirection: { x: number; y: number },
    action: Intent["action"],
    flickDirection: boolean,
    holdJump = false,
  ): InputFrame {
    const direction = { x: clampAxis(rawDirection.x), y: clampAxis(rawDirection.y) };
    const held = directionActions(direction);
    if (action) held.add(action);
    if (holdJump) held.add("jump");
    const pressed = new Set<ActionName>();
    const released = new Set<ActionName>();
    for (const heldAction of held) {
      if (!this.previousHeld.has(heldAction)) pressed.add(heldAction);
    }
    for (const previousAction of this.previousHeld) {
      if (!held.has(previousAction)) released.add(previousAction);
    }
    if (action) pressed.add(action);
    if (flickDirection) {
      const directionAction = actionForDirection(direction);
      if (directionAction) pressed.add(directionAction);
    }
    this.previousHeld = new Set(held);
    return { held, pressed, released, direction };
  }
}

export function createCpuController(
  slot: PlayerSlot,
  level: 1 | 2 | 3,
  seed?: number,
): CpuController {
  return new CpuController(slot, level, seed);
}

/** One-shot helper. Keep a CpuController instance for reaction timing and clean key edges. */
export function aiInput(
  snapshot: GameSnapshot,
  slot: PlayerSlot,
  level: 1 | 2 | 3,
  seed = snapshot.frame + 1,
): InputFrame {
  return new CpuController(slot, level, seed).next(snapshot);
}
