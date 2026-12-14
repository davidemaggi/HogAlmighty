import Phaser from 'phaser';
import { hintBox, pickBackground, SLINGSHOT_BACK, SLINGSHOT_FRONT } from '../../assets';
import { resolveDayLevel, todayBlessing, type CampaignDay, type TodayBlessing } from '../../core/campaign';
import type { Level } from '../../core/data/schemas';
import { generateValidLevel } from '../../core/gen';
import { MESSAGES, type MessageKey } from '../../core/i18n';
import { createBox2DWorld } from '../../core/physics/box2d';
import { DEFAULT_SIM_CONFIG } from '../../core/sim/config';
import { Simulation, type SimResult } from '../../core/sim/Simulation';
import { clampPull, launchVelocity, predictTrajectory } from '../../core/sim/trajectory';
import { createLogger } from '../../core/util/logger';
import { dist, type Vec2 } from '../../core/util/vec';
import { HANDMADE_LEVELS } from '../../levels';
import { audio } from '../audio';
import { i18n, t } from '../i18n';
import { drawBackdrop, slingshotPlaceholders } from '../placeholders';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, WORLD_PALETTE, css } from '../theme';
import { characterArt, characterTexture, EntityViews, placeCharacter } from '../views';
import type { ResultsData } from './ResultsScene';

const log = createLogger('game');

export type GameData =
  { mode: 'campaign'; dayIndex: number } | { mode: 'endless'; seed: number; depth: number };

/** HUD-facing snapshot, read each frame by the Hud scene. */
export interface HudState {
  title: string;
  subtitle: string;
  score: number;
  pigsLeft: number;
  nextPig: string | null;
  blessing: TodayBlessing | undefined;
  canUseAbility: boolean;
}

const GRAB_RADIUS = 150;
const MAX_STEPS_PER_FRAME = 6;
const END_DELAY_MS = 1400;
/** Never zoom in further than this (small levels). */
const MAX_ZOOM = 1.3;
/** Zoom used while following a pig in flight (never below the overview zoom). */
const FOLLOW_ZOOM = 1.15;
/** Seconds the camera lingers on the impact before easing back to the overview. */
const IMPACT_LINGER = 0.7;
/** Camera easing rate (1/s). */
const CAMERA_EASE = 3.5;

export function endlessDifficulty(depth: number): number {
  return Math.min(1, 0.3 + (depth - 1) * 0.07);
}

export class GameScene extends Phaser.Scene {
  private data_!: GameData;
  private sim: Simulation | null = null;
  private level: Level | null = null;
  private day: CampaignDay | null = null;
  private blessing: TodayBlessing | undefined;
  private views!: EntityViews;
  private accumulator = 0;
  private dragging = false;
  private pull: Vec2 = { x: 0, y: 0 };
  private ending = false;
  private disposed = false;

  private slingPig!: Phaser.GameObjects.Image;
  private bands!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;
  private queue: Phaser.GameObjects.Image[] = [];
  private overview = { zoom: 1, cx: 0, cy: 0, left: 0, right: 0, bottom: 0 };
  private followed: { id: number; linger: number } | null = null;

  constructor() {
    super('Game');
  }

  init(data: GameData): void {
    this.data_ = data;
    this.sim = null;
    this.level = null;
    this.day = null;
    this.blessing = undefined;
    this.accumulator = 0;
    this.dragging = false;
    this.pull = { x: 0, y: 0 };
    this.ending = false;
    this.disposed = false;
    this.queue = [];
  }

  create(): void {
    audio().music('game');
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    const waiting = this.add
      .text(WIDTH / 2, HEIGHT / 2, t('game.loading'), {
        fontFamily: FONT,
        fontSize: '40px',
        color: css(COLORS.cream),
      })
      .setOrigin(0.5);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.dispose());
    this.input.keyboard?.on('keydown-ESC', () => this.leave());

    this.setup()
      .then(() => waiting.destroy())
      .catch((err: unknown) => {
        log.error('failed to start level', err);
        waiting.setText(t('game.failed')).setAlign('center');
      });
  }

  /* --------------------------------------------------------------- setup */

  private async loadLevel(): Promise<Level> {
    const s = services();
    if (this.data_.mode === 'campaign') {
      const day = s.campaign[this.data_.dayIndex];
      if (!day) throw new Error(`No campaign day ${this.data_.dayIndex}`);
      this.day = day;
      const blessing = todayBlessing(day, new Date());
      this.blessing = blessing && { ...blessing, banner: i18n().blessingBanner(day) };
      return resolveDayLevel(day, s.registry, HANDMADE_LEVELS);
    }
    const { seed, depth } = this.data_;
    return generateValidLevel(
      {
        seed,
        difficulty: endlessDifficulty(depth),
        id: `purgatory-${seed}`,
        name: `Endless Purgatory · Circle ${depth}`,
        world: 0,
      },
      s.registry,
    );
  }

  private async setup(): Promise<void> {
    const level = await this.loadLevel();
    const s = services();
    const physics = await createBox2DWorld({
      pixelsPerMeter: DEFAULT_SIM_CONFIG.pixelsPerMeter,
      gravity: DEFAULT_SIM_CONFIG.gravity,
    });
    const sim = new Simulation(level, s.registry, physics);
    if (this.disposed) {
      sim.destroy();
      return;
    }
    this.level = level;
    this.sim = sim;
    log.info(`level ${level.id} "${level.name}" ready`);

    this.buildScenery(level);
    this.views = new EntityViews(this);
    this.views.sync(sim.entities());
    this.bindSimEvents(sim);
    this.bindInput();
    this.refreshQueue();
    this.scene.launch('Hud', { game: this });
  }

  /** Camera offset from the overview (world px) and zoom ratio, for the backdrop parallax. */
  backdropView(): { dx: number; dy: number; zoomRatio: number } {
    const cam = this.cameras.main;
    const o = this.overview;
    return {
      dx: cam.midPoint.x - o.cx,
      dy: cam.midPoint.y - o.cy,
      zoomRatio: cam.zoom / o.zoom,
    };
  }

  private buildScenery(level: Level): void {
    const { width, height } = level.bounds;
    const cam = this.cameras.main;
    const frame = this.actionFrame(level);
    this.overview = frame;
    // Backdrop is sized for the widest view; the follow camera only zooms in from there.
    const zoom = frame.zoom;
    cam.setZoom(zoom).centerOn(frame.cx, frame.cy);
    const palette = WORLD_PALETTE[level.world] ?? WORLD_PALETTE[1]!;

    const bg =
      level.world === 0
        ? undefined
        : pickBackground(level.world, level.id, (key) => this.textures.exists(key));
    if (bg) {
      // The painting lives in screen space (BackdropScene, rendered below this one) so it is
      // framed like the menus instead of being stretched over the whole level.
      cam.setBackgroundColor('rgba(0,0,0,0)');
      this.scene.launch('Backdrop', { game: this, key: bg });
    } else {
      drawBackdrop(this, level.world, width, level.groundY);
    }

    const ground = this.add.graphics().setDepth(-10);
    ground.fillStyle(palette.ground, 1).fillRect(-3000, level.groundY, width + 6000, height + 2000);
    ground.lineStyle(6, COLORS.ink, 1).lineBetween(-3000, level.groundY, width + 3000, level.groundY);
    // Terrain (hills): every shape is first drawn a little larger in ink, then all fills go on
    // top, so only the outline of the union shows and ramps join plateaus without seams. The
    // ground is drawn above both and hides whatever sits below groundY.
    const hillColor = Phaser.Display.Color.ValueToColor(palette.ground).darken(8).color;
    const OUTLINE = 4;
    for (const t of level.terrain) {
      this.add
        .rectangle(t.x, t.y, t.width + 2 * OUTLINE, t.height + 2 * OUTLINE, COLORS.ink)
        .setRotation(t.angle)
        .setDepth(-12);
      this.add.rectangle(t.x, t.y, t.width, t.height, hillColor).setRotation(t.angle).setDepth(-11);
    }
    if (level.water) {
      this.add
        .rectangle(
          width / 2,
          (level.water.y + height) / 2 + 500,
          width + 6000,
          height - level.water.y + 1000,
          0x3a7bd5,
          0.55,
        )
        .setDepth(30);
    }

    // Slingshot: back fork behind the pig, front fork in front of it.
    const anchor = level.slingshot;
    const ph = slingshotPlaceholders(this);
    const top = anchor.y - 12;
    const displayH = Math.max(80, level.groundY - top);
    const place = (key: string, fallback: string, depth: number): void => {
      const tex = this.textures.exists(key) ? key : fallback;
      const img = this.add.image(anchor.x, top, tex).setOrigin(0.5, 0).setDepth(depth);
      img.setDisplaySize((displayH * img.width) / img.height, displayH);
    };
    place(SLINGSHOT_BACK, ph.back, 15);
    place(SLINGSHOT_FRONT, ph.front, 25);

    this.bands = this.add.graphics().setDepth(19);
    this.dots = this.add.graphics().setDepth(30);
    this.slingPig = this.add.image(anchor.x, anchor.y, '__DEFAULT').setDepth(20).setVisible(false);
  }

  /**
   * Camera framing: just the action (slingshot to the far side of the structures), with the
   * ground near the bottom of the screen. Empty sky and field are cropped so figures read bigger.
   */
  private actionFrame(level: Level): GameScene['overview'] {
    const reg = services().registry;
    let right = level.slingshot.x + 600;
    let top = level.slingshot.y - 320;
    for (const b of level.blocks) {
      const def = reg.blocks.get(b.block);
      const half = def ? Math.hypot(def.widthPx, def.heightPx) / 2 : 60;
      right = Math.max(right, b.x + half);
      top = Math.min(top, b.y - half);
    }
    for (const e of level.enemies) {
      right = Math.max(right, e.x + 60);
      top = Math.min(top, e.y - 90);
    }
    const left = level.slingshot.x - 240;
    right += 200;
    top -= 160;
    const bottom = level.groundY + 70;
    const zoom = Math.min(WIDTH / (right - left), HEIGHT / (bottom - top), MAX_ZOOM);
    const viewH = HEIGHT / zoom;
    return { zoom, cx: (left + right) / 2, cy: bottom - viewH / 2, left, right, bottom };
  }

  private bindSimEvents(sim: Simulation): void {
    sim.events.on('launched', ({ vx, vy }) => {
      this.refreshQueue();
      audio().play('launch', { intensity: Math.hypot(vx, vy) / 1400 });
      this.time.delayedCall(90, () => audio().play('grunt'));
    });
    sim.events.on('damaged', ({ entity, amount }) => {
      if (entity.kind === 'block') audio().play('hit', { intensity: amount / 3 });
    });
    sim.events.on('phase', ({ phase }) => {
      if (phase === 'aiming') this.refreshQueue();
    });
    sim.events.on('destroyed', ({ entity, score }) => {
      if (entity.kind === 'enemy') audio().play('enemy');
      else if (entity.kind === 'block') audio().play('break', { material: entity.material.id });
      if (score > 0)
        this.floatText(
          entity.x,
          entity.y - 30,
          `+${i18n().number(score)}`,
          entity.kind === 'enemy' ? COLORS.gold : COLORS.cream,
        );
    });
    sim.events.on('explosion', ({ x, y, radius }) => {
      const ring = this.add.circle(x, y, radius * 0.2, 0xffb347, 0.8).setDepth(40);
      this.tweens.add({ targets: ring, radius, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      this.cameras.main.shake(220, 0.006);
      audio().play('boom');
    });
    sim.events.on('ability', ({ pig }) => {
      const flash = this.add.circle(pig.x, pig.y, pig.radius * 1.6, 0xffffff, 0.7).setDepth(35);
      this.tweens.add({
        targets: flash,
        alpha: 0,
        scale: 1.8,
        duration: 240,
        onComplete: () => flash.destroy(),
      });
    });
  }

  private bindInput(): void {
    const toWorld = (p: Phaser.Input.Pointer): Vec2 => {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      return { x: w.x, y: w.y };
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      const sim = this.sim;
      if (!sim || this.ending) return;
      const wp = toWorld(p);
      if (sim.canLaunch && dist(wp, sim.slingshot) < GRAB_RADIUS) {
        this.dragging = true;
        this.updatePull(wp);
      } else if (sim.phase === 'flying') {
        sim.activateAbility();
      }
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (this.dragging) this.updatePull(toWorld(p));
    });
    const release = (): void => {
      if (!this.dragging || !this.sim) return;
      this.dragging = false;
      this.dots.clear();
      if (!this.sim.launch(this.pull)) this.pull = { x: 0, y: 0 };
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, release);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, release);
    this.input.keyboard?.on('keydown-SPACE', () => this.sim?.activateAbility());
    this.input.keyboard?.on('keydown-R', () => this.restart());
  }

  /* ---------------------------------------------------------------- aiming */

  private updatePull(world: Vec2): void {
    const sim = this.sim!;
    const before = Math.hypot(this.pull.x, this.pull.y);
    this.pull = clampPull({ x: world.x - sim.slingshot.x, y: world.y - sim.slingshot.y }, sim.config);
    const after = Math.hypot(this.pull.x, this.pull.y);
    if (Math.abs(after - before) > 12) audio().play('stretch', { intensity: after / sim.config.maxPull });
    const v = launchVelocity(this.pull, sim.config);
    const groundY = sim.level.groundY;
    const pts = predictTrajectory(sim.slingshot, v, sim.config, {
      steps: 110,
      sampleEvery: 4,
      stopWhen: (p) => p.y > groundY,
    });
    this.dots.clear();
    const weak = Math.hypot(this.pull.x, this.pull.y) < sim.config.minPull;
    pts.forEach((p, i) => {
      const r = Math.max(3, 9 - i * 0.25);
      this.dots.fillStyle(COLORS.ink, weak ? 0.15 : 0.5).fillCircle(p.x + 2, p.y + 2, r);
      this.dots.fillStyle(COLORS.cream, weak ? 0.3 : 0.95).fillCircle(p.x, p.y, r);
    });
  }

  private refreshQueue(): void {
    const sim = this.sim;
    if (!sim) return;
    for (const q of this.queue) q.destroy();
    this.queue = [];
    const reg = services().registry;
    const waiting = sim.pigsRemaining.slice(1);
    waiting.forEach((typeId, i) => {
      const charId = reg.pigs.get(typeId)?.characterIds[0] ?? 'pig-male';
      const art = characterArt(charId);
      const img = this.add.image(0, 0, characterTexture(this, charId, 'idle')).setDepth(12);
      placeCharacter(
        img,
        art,
        sim.slingshot.x - 90 - i * 62,
        sim.level.groundY - hintBox(art.hint).height / 2,
      );
      this.queue.push(img);
    });
  }

  private drawSling(): void {
    const sim = this.sim!;
    const a = sim.slingshot;
    const showPig = sim.canLaunch && !this.ending;
    this.bands.clear();
    if (!showPig) {
      this.slingPig.setVisible(false);
      return;
    }
    const typeId = sim.pigsRemaining[0]!;
    const charId = services().registry.pigs.get(typeId)?.characterIds[0] ?? 'pig-male';
    const art = characterArt(charId);
    const tex = characterTexture(this, charId, 'idle');
    if (this.slingPig.texture.key !== tex) this.slingPig.setTexture(tex);
    const p = this.dragging ? { x: a.x + this.pull.x, y: a.y + this.pull.y } : a;
    placeCharacter(this.slingPig.setVisible(true), art, p.x, p.y);
    if (this.dragging) {
      this.bands.lineStyle(7, 0x4a2a18, 1);
      this.bands.lineBetween(a.x + 14, a.y - 4, p.x, p.y);
      this.bands.lineBetween(a.x - 14, a.y - 4, p.x, p.y);
    }
  }

  /* ------------------------------------------------------------- main loop */

  override update(_time: number, delta: number): void {
    const sim = this.sim;
    if (!sim) return;
    const dt = sim.config.dt;
    this.accumulator += Math.min(delta, 100) / 1000;
    let n = 0;
    while (this.accumulator >= dt && n < MAX_STEPS_PER_FRAME) {
      sim.step();
      this.accumulator -= dt;
      n++;
    }
    if (n === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    this.views.sync(sim.entities());
    this.drawSling();
    this.updateCamera(delta / 1000);

    if (!this.ending && (sim.phase === 'won' || sim.phase === 'lost')) {
      this.ending = true;
      this.time.delayedCall(END_DELAY_MS, () => this.finish(sim.result()));
    }
  }

  /**
   * Overview of the whole level while aiming; while a pig flies, zoom in and follow it until it
   * hits something, linger briefly on the impact, then ease back.
   */
  private updateCamera(dt: number): void {
    const sim = this.sim!;
    const cam = this.cameras.main;
    const o = this.overview;
    const pig = sim.activePig;
    if (pig && pig.alive && sim.phase === 'flying' && !this.dragging) {
      if (this.followed?.id !== pig.id) this.followed = { id: pig.id, linger: IMPACT_LINGER };
      if (pig.hasImpacted) {
        if (this.followed.linger === IMPACT_LINGER) audio().play('grunt');
        this.followed.linger -= dt;
      }
    } else {
      this.followed = null;
    }
    const pigToFollow = this.followed && this.followed.linger > 0 ? pig : null;

    let zoom = o.zoom;
    let cx = o.cx;
    let cy = o.cy;
    if (pigToFollow) {
      zoom = Math.max(o.zoom, Math.min(FOLLOW_ZOOM, MAX_ZOOM));
      const viewW = WIDTH / zoom;
      const viewH = HEIGHT / zoom;
      cx = Phaser.Math.Clamp(
        pigToFollow.x,
        o.left + viewW / 2,
        Math.max(o.left + viewW / 2, o.right - viewW / 2),
      );
      // Keep the ground at the bottom; rise only if the pig would leave the top.
      cy = Math.min(o.bottom - viewH / 2, pigToFollow.y - 120 + viewH / 2);
    }
    const k = 1 - Math.exp(-CAMERA_EASE * dt);
    const cur = cam.midPoint;
    cam.setZoom(cam.zoom + (zoom - cam.zoom) * k);
    cam.centerOn(cur.x + (cx - cur.x) * k, cur.y + (cy - cur.y) * k);
  }

  hudState(): HudState | null {
    const sim = this.sim;
    if (!sim || !this.level) return null;
    const { title, subtitle } = this.titles();
    const pig = sim.activePig;
    return {
      title,
      subtitle,
      score: sim.score,
      pigsLeft: sim.pigsRemaining.length,
      nextPig: this.pigName(sim.pigsRemaining[0]),
      blessing: this.blessing,
      canUseAbility:
        sim.phase === 'flying' && !!pig && pig.alive && !pig.abilityUsed && pig.behaviors.length > 0,
    };
  }

  /** Localised level title and subtitle for the HUD and results. */
  private titles(): { title: string; subtitle: string } {
    const tr = i18n();
    if (this.data_.mode === 'campaign' && this.day) {
      return {
        title: tr.dayTitle(this.day),
        subtitle: t('game.daySubtitle', {
          date: tr.date(this.day.month, this.day.day),
          season: tr.seasonName(this.day.world),
        }),
      };
    }
    const depth = this.data_.mode === 'endless' ? this.data_.depth : 1;
    return { title: t('game.endlessTitle', { depth }), subtitle: t('game.endlessSubtitle') };
  }

  private pigName(typeId: string | undefined): string | null {
    if (!typeId) return null;
    const key = `pig.${typeId}`;
    return key in MESSAGES.en ? t(key as MessageKey) : typeId;
  }

  /* ------------------------------------------------------------- endings */

  private finish(result: SimResult): void {
    if (this.disposed) return;
    const s = services();
    const multiplier = result.won && this.blessing ? this.blessing.scoreMultiplier : 1;
    const score = Math.round(result.score * multiplier);
    let newBest = false;
    if (this.data_.mode === 'campaign' && this.day) {
      const prev = s.progress.record(this.day.levelId)?.bestScore ?? 0;
      s.progress.recordResult({
        levelId: this.day.levelId,
        dayKey: this.day.key,
        won: result.won,
        score,
        stars: result.stars,
        blessed: !!this.blessing,
      });
      newBest = result.won && score > prev;
    }
    const data: ResultsData = {
      game: this.data_,
      won: result.won,
      score,
      baseScore: result.score,
      stars: result.stars,
      title: this.titles().title,
      blessing: result.won ? this.blessing?.banner : undefined,
      newBest,
    };
    this.scene.stop('Hud');
    this.scene.stop('Backdrop');
    this.scene.start('Results', data);
  }

  restart(): void {
    this.scene.stop('Hud');
    this.scene.stop('Backdrop');
    this.scene.restart(this.data_);
  }

  leave(): void {
    this.scene.stop('Hud');
    this.scene.stop('Backdrop');
    if (this.data_.mode === 'campaign' && this.day)
      this.scene.start('LevelSelect', { month: this.day.month });
    else this.scene.start('MainMenu');
  }

  private floatText(x: number, y: number, text: string, color: number): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: FONT,
        fontSize: '34px',
        color: css(color),
        fontStyle: 'bold',
        stroke: css(COLORS.ink),
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 1100, onComplete: () => t.destroy() });
  }

  private dispose(): void {
    this.disposed = true;
    this.input.removeAllListeners();
    this.input.keyboard?.removeAllListeners();
    this.views?.destroy();
    this.sim?.destroy();
    this.sim = null;
  }
}
