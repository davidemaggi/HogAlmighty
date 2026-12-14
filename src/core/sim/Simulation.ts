import type { ContentRegistry } from '../data/registry';
import { characterHint } from '../data/registry';
import type { BlockDef, Level, PhysicsHint } from '../data/schemas';
import type { BodyDesc, PhysicsWorld, ShapeDesc } from '../physics/types';
import { Emitter } from '../util/emitter';
import { createLogger, type Logger } from '../util/logger';
import { Rng, hashString } from '../util/rng';
import { dist, type Vec2 } from '../util/vec';
import { createDefaultBehaviorRegistry, type BehaviorRegistry } from './behaviors/registry';
import type { BehaviorContext, BehaviorInstance, ImpactInfo, SimulationApi } from './behaviors/types';
import { DEFAULT_SIM_CONFIG, type SimConfig } from './config';
import type { BlockEntity, EnemyEntity, Entity, PigEntity } from './entities';
import { blowsFromImpulse, computeStars, impactDamage, impactImpulse, type Stars } from './scoring';
import { launchVelocity } from './trajectory';
import { blankState } from '../physics/box2d';

export type SimPhase = 'aiming' | 'flying' | 'won' | 'lost';

export interface SimEvents extends Record<string, unknown> {
  phase: { phase: SimPhase; turn: number };
  launched: { pig: PigEntity; vx: number; vy: number };
  ability: { pig: PigEntity };
  damaged: { entity: Entity; amount: number };
  destroyed: { entity: Entity; score: number };
  removed: { entity: Entity };
  score: { score: number; delta: number };
  explosion: { x: number; y: number; radius: number };
  fx: { name: string; data: Record<string, unknown> };
  turnEnd: { turn: number };
}

export interface SimResult {
  won: boolean;
  score: number;
  stars: Stars;
  pigsUsed: number;
  pigsLeft: number;
}

export interface SimulationOptions {
  config?: Partial<SimConfig>;
  behaviors?: BehaviorRegistry;
  /** Overrides the RNG seed (defaults to level.seed or a hash of level.id). */
  seed?: number;
  logger?: Logger;
}

/**
 * Headless, deterministic game simulation. Advance with `step()` at a fixed rate;
 * the view layer only reads entity state and listens to events.
 */
export class Simulation {
  readonly config: Readonly<SimConfig>;
  readonly events: Emitter<SimEvents>;
  readonly level: Level;
  readonly rng: Rng;

  private readonly physics: PhysicsWorld;
  private readonly registry: ContentRegistry;
  private readonly behaviors: BehaviorRegistry;
  private readonly log: Logger;
  private readonly byId = new Map<number, Entity>();
  private readonly physical = new Map<number, Entity>();
  private nextEntityId = 1;
  private readonly api: SimulationApi;
  private readonly scratch = blankState();
  /** Sim time of each block's last blow, for `blowCooldown`. */
  private readonly lastBlow = new Map<number, number>();

  private _phase: SimPhase = 'aiming';
  private _time = 0;
  private _turn = 0;
  private _score = 0;
  private pigQueue: string[];
  private pigsUsed = 0;
  private currentPig: PigEntity | null = null;
  private restTimer = 0;
  private turnTimer = 0;
  /** Seconds since the last enemy went down (while pigs are still flying). */
  private clearTimer = 0;
  /** Earlier pigs still in the world after a quick relaunch; removed at turn end. */
  private readonly spentPigs: PigEntity[] = [];
  private stepCount = 0;
  private readonly pendingPurge: number[] = [];

  constructor(level: Level, registry: ContentRegistry, physics: PhysicsWorld, opts: SimulationOptions = {}) {
    this.level = level;
    this.registry = registry;
    this.physics = physics;
    this.config = { ...DEFAULT_SIM_CONFIG, ...opts.config };
    this.behaviors = opts.behaviors ?? createDefaultBehaviorRegistry();
    this.log = opts.logger ?? createLogger(`sim:${level.id}`);
    this.rng = new Rng(opts.seed ?? level.seed ?? hashString(level.id));
    this.events = new Emitter<SimEvents>((err, ev) =>
      this.log.error(`listener for "${String(ev)}" threw`, err),
    );
    this.pigQueue = [...level.pigs];
    this.physics.setGravity(this.config.gravity.x, this.config.gravity.y);
    this.api = this.createApi();
    this.buildWorld();
  }

  /* ------------------------------------------------------------- accessors */

  get phase(): SimPhase {
    return this._phase;
  }
  get time(): number {
    return this._time;
  }
  get turn(): number {
    return this._turn;
  }
  get score(): number {
    return this._score;
  }
  get steps(): number {
    return this.stepCount;
  }
  get pigsRemaining(): readonly string[] {
    return this.pigQueue;
  }
  get activePig(): PigEntity | null {
    return this.currentPig;
  }
  /**
   * True when a pig can be launched: while aiming, or during a flight once `reloadTime`
   * has passed since the last launch (the previous pig may still be moving).
   */
  get canLaunch(): boolean {
    if (this.pigQueue.length === 0) return false;
    if (this._phase === 'aiming') return true;
    return this._phase === 'flying' && this.turnTimer >= this.config.reloadTime;
  }
  get slingshot(): Vec2 {
    return this.level.slingshot;
  }

  entities(): IterableIterator<Entity> {
    return this.byId.values();
  }

  getEntity(id: number): Entity | undefined {
    return this.byId.get(id);
  }

  enemiesAlive(): number {
    let n = 0;
    for (const e of this.byId.values()) if (e.kind === 'enemy' && e.alive) n++;
    return n;
  }

  result(): SimResult {
    const won = this._phase === 'won';
    return {
      won,
      score: this._score,
      stars: computeStars(this._score, this.level.parScore, won),
      pigsUsed: this.pigsUsed,
      pigsLeft: this.pigQueue.length,
    };
  }

  /* ------------------------------------------------------------- commands */

  /** Launch the next pig with a drag vector (drag point − slingshot anchor). */
  launch(pull: Vec2): boolean {
    if (!this.canLaunch) return false;
    if (Math.hypot(pull.x, pull.y) < this.config.minPull) return false;
    const typeId = this.pigQueue.shift()!;
    const type = this.registry.pigs.get(typeId);
    if (!type) {
      this.log.error(`Unknown pig type "${typeId}" in queue; skipped`);
      return false;
    }
    const characterId = this.rng.pick(type.characterIds);
    const hint = characterHint(this.registry, characterId);
    const v = launchVelocity(pull, this.config);
    const { x, y } = this.level.slingshot;
    const pig: PigEntity = {
      ...this.baseEntity('pig', x, y, 0, hintRadius(hint), 1),
      kind: 'pig',
      type,
      characterId,
      hasImpacted: false,
      abilityUsed: false,
      behaviors: type.behaviors.map((b) => this.behaviors.instantiate(b)),
    };
    this.addEntity(pig, {
      kind: 'dynamic',
      x,
      y,
      shape: hintShape(hint),
      density: type.density,
      friction: type.friction,
      restitution: type.restitution,
      bullet: true,
      angularDamping: 0.6,
      userData: pig.id,
    });
    this.physics.setVelocity(pig.body!, v.x, v.y);
    pig.vx = v.x;
    pig.vy = v.y;
    if (this.currentPig?.alive) this.spentPigs.push(this.currentPig);
    this.currentPig = pig;
    this.pigsUsed++;
    this.turnTimer = 0;
    this.restTimer = 0;
    this.setPhase('flying');
    this.events.emit('launched', { pig, vx: v.x, vy: v.y });
    this.runHook(pig, 'onLaunch');
    return true;
  }

  /** In-flight tap. Returns true if an ability fired. */
  activateAbility(): boolean {
    const pig = this.currentPig;
    if (this._phase !== 'flying' || !pig || !pig.alive || pig.abilityUsed) return false;
    let used = false;
    for (const inst of pig.behaviors) {
      const fn = inst.behavior.onTap;
      if (fn && this.safeHook(pig, inst, () => fn(this.ctx(pig, inst)))) used = true;
    }
    if (used) {
      pig.abilityUsed = true;
      this.events.emit('ability', { pig });
    }
    return used;
  }

  /** Advance exactly one fixed timestep. */
  step(): void {
    if (this._phase === 'won' || this._phase === 'lost') return;
    const dt = this.config.dt;
    for (const id of this.pendingPurge) this.byId.delete(id);
    this.pendingPurge.length = 0;
    this.physics.step(dt, this.config.subSteps);
    this._time += dt;
    this.stepCount++;
    this.syncStates();
    this.processHits();
    for (const e of [...this.byId.values()]) {
      if (!e.alive) continue;
      for (const inst of e.behaviors) {
        const fn = inst.behavior.onUpdate;
        if (fn) this.safeHook(e, inst, () => fn(this.ctx(e, inst), dt));
      }
    }
    this.checkOutOfBounds();
    this.updateTurn(dt);
  }

  /** Run `n` steps (headless helpers, tests). */
  advance(n: number): void {
    for (let i = 0; i < n && this._phase !== 'won' && this._phase !== 'lost'; i++) this.step();
  }

  destroy(): void {
    this.events.clear();
    this.physics.destroy();
    this.byId.clear();
    this.physical.clear();
  }

  /* ------------------------------------------------------------ world setup */

  private buildWorld(): void {
    const { bounds, groundY } = this.level;
    const groundH = Math.max(40, bounds.height - groundY + 400);
    this.physics.createBody({
      kind: 'static',
      x: bounds.width / 2,
      y: groundY + groundH / 2,
      shape: { type: 'box', width: bounds.width + 4000, height: groundH },
      friction: 0.9,
      userData: 0,
    });
    for (const t of this.level.terrain) {
      this.physics.createBody({
        kind: 'static',
        x: t.x,
        y: t.y,
        angle: t.angle,
        shape: { type: 'box', width: t.width, height: t.height },
        friction: 0.9,
        userData: 0,
      });
    }
    for (const b of this.level.blocks) {
      const def = this.registry.blocks.get(b.block);
      if (!def) throw new Error(`Unknown block "${b.block}" in level ${this.level.id}`);
      const material = this.registry.materials.get(def.material);
      if (!material) throw new Error(`Unknown material "${def.material}" for block ${def.id}`);
      const e: BlockEntity = {
        ...this.baseEntity(
          'block',
          b.x,
          b.y,
          b.angle,
          Math.hypot(def.widthPx, def.heightPx) / 2,
          material.hits,
        ),
        kind: 'block',
        def,
        material,
      };
      this.addEntity(e, {
        kind: 'dynamic',
        x: b.x,
        y: b.y,
        angle: b.angle,
        shape: blockShape(def),
        density: material.density,
        friction: material.friction,
        restitution: material.restitution,
        userData: e.id,
      });
    }
    for (const en of this.level.enemies) {
      const type = this.registry.enemies.get(en.type);
      if (!type) throw new Error(`Unknown enemy "${en.type}" in level ${this.level.id}`);
      const hint = characterHint(this.registry, type.characterId);
      const e: EnemyEntity = {
        ...this.baseEntity('enemy', en.x, en.y, en.angle, hintRadius(hint), type.hp),
        kind: 'enemy',
        type,
        characterId: type.characterId,
        behaviors: type.behaviors.map((b) => this.behaviors.instantiate(b)),
      };
      this.addEntity(e, {
        kind: 'dynamic',
        x: en.x,
        y: en.y,
        angle: en.angle,
        shape: hintShape(hint),
        density: type.density,
        friction: type.friction,
        restitution: type.restitution,
        gravityScale: type.gravityScale,
        angularDamping: 0.3,
        userData: e.id,
      });
    }
    this.startTurn();
  }

  private baseEntity(kind: Entity['kind'], x: number, y: number, angle: number, radius: number, hp: number) {
    return {
      id: this.nextEntityId++,
      kind,
      body: null,
      x,
      y,
      angle,
      vx: 0,
      vy: 0,
      angularVelocity: 0,
      hp,
      maxHp: hp,
      alive: true,
      radius,
      behaviors: [] as BehaviorInstance[],
    };
  }

  private addEntity(e: Entity, desc: BodyDesc): void {
    e.body = this.physics.createBody(desc);
    this.byId.set(e.id, e);
    this.physical.set(e.id, e);
  }

  /* ---------------------------------------------------------------- per step */

  private syncStates(): void {
    for (const e of this.byId.values()) {
      if (!e.alive || e.body === null) continue;
      const s = this.physics.getState(e.body, this.scratch);
      e.x = s.x;
      e.y = s.y;
      e.angle = s.angle;
      e.vx = s.vx;
      e.vy = s.vy;
      e.angularVelocity = s.angularVelocity;
    }
  }

  private processHits(): void {
    const hits = this.physics.hitEvents();
    if (hits.length === 0) return;
    const grace = this._time < this.config.settleGrace;
    for (const h of hits) {
      const a = h.a ? (this.physical.get(h.a) ?? null) : null;
      const b = h.b ? (this.physical.get(h.b) ?? null) : null;
      if ((a && !a.alive) || (b && !b.alive)) continue;
      const massA = a?.body != null ? this.physics.getMass(a.body) : 0;
      const massB = b?.body != null ? this.physics.getMass(b.body) : 0;
      const impulse = impactImpulse(h.approachSpeed, massA, massB);
      for (const [self, other] of [
        [a, b],
        [b, a],
      ] as const) {
        if (!self) continue;
        if (self.kind === 'pig' && self === this.currentPig) {
          const first = !self.hasImpacted;
          self.hasImpacted = true;
          if (first) this.runHook(self, 'onImpact', { other, impulse, x: h.x, y: h.y });
        } else if (self.kind !== 'pig') {
          for (const inst of self.behaviors) {
            const fn = inst.behavior.onImpact;
            if (fn)
              this.safeHook(self, inst, () => fn(this.ctx(self, inst), { other, impulse, x: h.x, y: h.y }));
          }
        }
        if (grace || self.kind === 'pig') continue;
        const mult = other?.kind === 'pig' ? other.type.impactMultiplier : 1;
        if (self.kind === 'block') {
          const m = self.material;
          const blows = blowsFromImpulse(impulse, m.impactThreshold, m.heavyImpulse, mult);
          if (blows === 0) continue;
          const last = this.lastBlow.get(self.id) ?? -Infinity;
          if (this._time - last < this.config.blowCooldown) continue;
          this.lastBlow.set(self.id, this._time);
          this.applyDamage(self, blows, other);
        } else {
          const dmg = impactDamage(impulse, self.type.impactThreshold, 1, mult);
          if (dmg > 0) this.applyDamage(self, dmg, other);
        }
      }
    }
  }

  private checkOutOfBounds(): void {
    const { width, height } = this.level.bounds;
    const m = this.config.outOfBoundsMargin;
    for (const e of [...this.byId.values()]) {
      if (!e.alive) continue;
      if (e.y > height + m || e.x < -m || e.x > width + m) {
        if (e.kind === 'pig') this.removeEntity(e);
        else this.kill(e, null);
      }
    }
  }

  private updateTurn(dt: number): void {
    if (this._phase === 'aiming') {
      // Structures can collapse on their own (or under a boss); win as soon as it's quiet.
      if (this.enemiesAlive() === 0 && this.isAtRest(dt)) this.finish(true);
      return;
    }
    if (this._phase !== 'flying') return;
    this.turnTimer += dt;
    this.clearTimer = this.enemiesAlive() === 0 ? this.clearTimer + dt : 0;
    const rest = this.isAtRest(dt);
    if (
      (rest && !this.anyBusy()) ||
      this.turnTimer >= this.config.maxTurnTime ||
      this.clearTimer >= this.config.winSettleTime
    )
      this.endTurn();
  }

  private isAtRest(dt: number): boolean {
    const { restLinearSpeed, restAngularSpeed, restTime } = this.config;
    let moving = false;
    for (const e of this.byId.values()) {
      if (!e.alive) continue;
      if (Math.hypot(e.vx, e.vy) > restLinearSpeed || Math.abs(e.angularVelocity) > restAngularSpeed) {
        moving = true;
        break;
      }
    }
    this.restTimer = moving ? 0 : this.restTimer + dt;
    return this.restTimer >= restTime;
  }

  private anyBusy(): boolean {
    for (const e of this.byId.values()) {
      if (!e.alive) continue;
      for (const inst of e.behaviors) {
        const fn = inst.behavior.isBusy;
        if (fn && this.safeHook(e, inst, () => fn(this.ctx(e, inst)))) return true;
      }
    }
    return false;
  }

  private endTurn(): void {
    if (this.currentPig?.alive) this.removeEntity(this.currentPig);
    for (const pig of this.spentPigs) this.removeEntity(pig);
    this.spentPigs.length = 0;
    this.currentPig = null;
    this.clearTimer = 0;
    this.forEachHook('onTurnEnd');
    this.events.emit('turnEnd', { turn: this._turn });
    if (this.enemiesAlive() === 0) return this.finish(true);
    if (this.pigQueue.length === 0) return this.finish(false);
    this._turn++;
    this.startTurn();
  }

  private startTurn(): void {
    this.restTimer = 0;
    this.setPhase('aiming');
    this.forEachHook('onTurnStart');
  }

  private finish(won: boolean): void {
    if (won && this.pigQueue.length > 0) this.addScore(this.pigQueue.length * this.config.unusedPigBonus);
    this.setPhase(won ? 'won' : 'lost');
  }

  private setPhase(phase: SimPhase): void {
    this._phase = phase;
    this.events.emit('phase', { phase, turn: this._turn });
  }

  /* ------------------------------------------------------- damage & removal */

  private applyDamage(target: Entity, amount: number, source: Entity | null): void {
    if (!target.alive || amount <= 0 || target.kind === 'pig') return;
    target.hp = Math.max(0, target.hp - amount);
    this.events.emit('damaged', { entity: target, amount });
    for (const inst of target.behaviors) {
      const fn = inst.behavior.onDamage;
      if (fn) this.safeHook(target, inst, () => fn(this.ctx(target, inst), amount, source));
    }
    if (target.hp <= 0) this.kill(target, source);
  }

  /** Destroy a block / defeat an enemy, awarding score. */
  private kill(target: Entity, _source: Entity | null): void {
    if (!target.alive) return;
    target.hp = 0;
    const score =
      target.kind === 'block' ? target.material.score : target.kind === 'enemy' ? target.type.score : 0;
    this.runHook(target, 'onDefeat');
    this.detach(target);
    this.events.emit('destroyed', { entity: target, score });
    if (score) this.addScore(score);
  }

  private removeEntity(e: Entity): void {
    if (!e.alive) return;
    this.detach(e);
    this.events.emit('removed', { entity: e });
  }

  private detach(e: Entity): void {
    e.alive = false;
    if (e.body !== null) this.physics.destroyBody(e.body);
    e.body = null;
    this.physical.delete(e.id);
    // Stays visible (alive = false) until the next step, so views can show the final state.
    this.pendingPurge.push(e.id);
  }

  private addScore(delta: number): void {
    this._score += delta;
    this.events.emit('score', { score: this._score, delta });
  }

  /* ------------------------------------------------------------- behaviors */

  private ctx(self: Entity, inst: BehaviorInstance): BehaviorContext<never> {
    return { sim: this.api, self, params: inst.params as never };
  }

  private safeHook<T>(e: Entity, inst: BehaviorInstance, fn: () => T): T | undefined {
    try {
      return fn();
    } catch (err) {
      this.log.error(`behavior "${inst.id}" on entity ${e.id} threw`, err);
      return undefined;
    }
  }

  private runHook(
    e: Entity,
    hook: 'onLaunch' | 'onDefeat' | 'onTurnStart' | 'onTurnEnd' | 'onImpact',
    info?: ImpactInfo,
  ): void {
    for (const inst of e.behaviors) {
      const fn = inst.behavior[hook] as
        ((ctx: BehaviorContext<never>, info?: ImpactInfo) => void) | undefined;
      if (fn) this.safeHook(e, inst, () => fn.call(inst.behavior, this.ctx(e, inst), info));
    }
  }

  private forEachHook(hook: 'onTurnStart' | 'onTurnEnd'): void {
    for (const e of [...this.byId.values()]) if (e.alive) this.runHook(e, hook);
  }

  private createApi(): SimulationApi {
    // Getters must read live sim fields; an alias keeps the facade a plain object.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const sim = this;
    return {
      get config() {
        return sim.config;
      },
      get rng() {
        return sim.rng;
      },
      get log() {
        return sim.log;
      },
      get time() {
        return sim._time;
      },
      get turn() {
        return sim._turn;
      },
      setVelocity(e, vx, vy) {
        if (e.alive && e.body !== null) {
          sim.physics.setVelocity(e.body, vx, vy);
          e.vx = vx;
          e.vy = vy;
        }
      },
      applyImpulse(e, ix, iy) {
        if (e.alive && e.body !== null) sim.physics.applyImpulse(e.body, ix, iy);
      },
      explode(source, x, y, radius, impulse, damage) {
        sim.physics.explode(x, y, radius, impulse);
        sim.events.emit('explosion', { x, y, radius });
        for (const t of sim.api.entitiesWithin(x, y, radius)) {
          if (t === source) continue;
          const d = Math.max(0, dist(t, { x, y }) - t.radius * 0.5);
          const amount = damage * Math.max(0, 1 - d / radius);
          // Blocks count blows, not damage points.
          sim.applyDamage(
            t,
            t.kind === 'block' ? Math.ceil(amount / sim.config.explosionDamagePerBlow) : amount,
            source,
          );
        }
      },
      damage(target, amount, source) {
        sim.applyDamage(target, amount, source);
      },
      remove(e) {
        sim.removeEntity(e);
      },
      entitiesWithin(x, y, radius) {
        const out: Entity[] = [];
        for (const e of sim.byId.values()) if (e.alive && dist(e, { x, y }) <= radius + e.radius) out.push(e);
        return out;
      },
      fx(name, data) {
        sim.events.emit('fx', { name, data });
      },
    };
  }
}

/* ------------------------------------------------------------------ helpers */

export function hintShape(h: PhysicsHint): ShapeDesc {
  return h.shape === 'circle'
    ? { type: 'circle', radius: h.radius }
    : { type: 'capsule', width: h.width, height: h.height };
}

export function hintRadius(h: PhysicsHint): number {
  return h.shape === 'circle' ? h.radius : Math.max(h.width, h.height) / 2;
}

export function blockShape(def: BlockDef): ShapeDesc {
  switch (def.shape) {
    case 'rect':
      return { type: 'box', width: def.widthPx, height: def.heightPx };
    case 'circle':
      return { type: 'circle', radius: Math.min(def.widthPx, def.heightPx) / 2 };
    case 'triangle': {
      const w = def.widthPx / 2;
      const h = def.heightPx / 2;
      return {
        type: 'polygon',
        points: [
          { x: 0, y: -h },
          { x: w, y: h },
          { x: -w, y: h },
        ],
      };
    }
  }
}
