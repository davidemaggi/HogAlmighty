import type Phaser from 'phaser';
import { RESULTS_LOSE, RESULTS_WIN } from '../assets';
import { mascot } from './decor';
import { COLORS, HEIGHT, WIDTH } from './theme';

/**
 * Procedural results-screen scenery: angelic trumpets and rays of light for a win, Golgotha under a
 * stormy sky for a loss. Uses the painted `bg:results-win` / `bg:results-lose` when present and draws
 * everything with Graphics otherwise.
 */

function lerpColor(a: number, b: number, k: number): number {
  const ch = (c: number, s: number): number => (c >> s) & 0xff;
  const mix = (s: number): number => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * k);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

/** Vertical gradient made of thin bands (works on every renderer). */
function skyGradient(scene: Phaser.Scene, top: number, bottom: number): void {
  const g = scene.add.graphics();
  const bands = 36;
  const h = HEIGHT / bands;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(lerpColor(top, bottom, i / (bands - 1)), 1).fillRect(0, i * h, WIDTH, h + 1);
  }
}

/** Deterministic sequence for decoration layout (no Math.random). */
function seq(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------------ win */

function trumpet(
  scene: Phaser.Scene,
  x: number,
  y: number,
  angle: number,
  flip: boolean,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const gold = COLORS.gold;
  const shade = 0xb5862a;
  const light = 0xffe7a0;
  // Banner hanging from the tube.
  const banner = [
    { x: 90, y: 8 },
    { x: 250, y: 8 },
    { x: 250, y: 150 },
    { x: 170, y: 118 },
    { x: 90, y: 150 },
  ] as unknown as Phaser.Math.Vector2[];
  g.fillStyle(0xb0283a, 1);
  g.fillPoints(banner, true);
  g.lineStyle(5, gold, 1).strokePoints(banner, true);
  g.fillStyle(gold, 1).fillRect(162, 30, 16, 66).fillRect(140, 46, 60, 14);
  // Mouthpiece, tube, valves and bell.
  g.fillStyle(shade, 1).fillCircle(-150, 0, 13);
  g.fillStyle(gold, 1).fillRect(-150, -9, 330, 18);
  g.fillStyle(light, 1).fillRect(-140, -7, 300, 5);
  g.fillStyle(shade, 1);
  for (const vx of [-40, -10, 20]) g.fillRect(vx, -34, 14, 26);
  g.fillStyle(gold, 1);
  for (const vx of [-40, -10, 20]) g.fillCircle(vx + 7, -36, 9);
  g.fillStyle(gold, 1).fillTriangle(170, -9, 170, 9, 330, 70).fillTriangle(170, -9, 330, -70, 330, 70);
  g.fillStyle(light, 1).fillTriangle(175, -6, 330, -66, 330, -50);
  g.fillStyle(shade, 1).fillEllipse(330, 0, 34, 144);
  g.fillStyle(0x6e4c12, 1).fillEllipse(334, 0, 18, 110);
  c.add(g);
  c.setRotation(angle);
  c.setScale(flip ? -0.8 : 0.8, 0.8);
  return c;
}

/** Rays of light, two trumpets blowing toward the title, cherubs and rising sparkles. */
/** Painted backdrop (cover-fit) when the art exists; the procedural scene is the fallback. */
function paintedBackdrop(scene: Phaser.Scene, key: string): boolean {
  if (!scene.textures.exists(key)) return false;
  const img = scene.add.image(WIDTH / 2, HEIGHT / 2, key);
  img.setScale(Math.max(WIDTH / img.width, HEIGHT / img.height));
  return true;
}

export function heavenScene(scene: Phaser.Scene): void {
  if (paintedBackdrop(scene, RESULTS_WIN)) {
    sparkles(scene);
    return;
  }
  skyGradient(scene, 0x2f4f9e, 0x8c5aa0);
  const cx = WIDTH / 2;

  const rays = scene.add.graphics({ x: cx, y: -60 });
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * Math.PI * 2;
    const a1 = a0 + Math.PI / count;
    rays
      .fillStyle(0xffe7a0, 0.12)
      .fillTriangle(0, 0, Math.cos(a0) * 2200, Math.sin(a0) * 2200, Math.cos(a1) * 2200, Math.sin(a1) * 2200);
  }
  scene.tweens.add({ targets: rays, rotation: Math.PI * 2, duration: 90000, repeat: -1 });
  scene.add.circle(cx, -60, 260, 0xfff4e0, 0.25);
  scene.add.circle(cx, -60, 160, 0xfff4e0, 0.35);

  // Soft cloud bank along the bottom.
  const clouds = scene.add.graphics();
  const r = seq(41);
  for (let x = -40; x < WIDTH + 80; x += 90) {
    clouds.fillStyle(0xfff4e0, 0.85).fillCircle(x, HEIGHT - 30 + r() * 30, 70 + r() * 50);
  }

  for (const flip of [false, true]) {
    const t = trumpet(scene, flip ? WIDTH - 200 : 200, 330, flip ? 0.45 : -0.45, flip);
    scene.tweens.add({
      targets: t,
      rotation: t.rotation + (flip ? 0.06 : -0.06),
      y: 318,
      duration: 260,
      yoyo: true,
      repeat: -1,
      repeatDelay: 900,
      ease: 'Sine.inOut',
    });
  }
  mascot(scene, 'cherub', 170, HEIGHT - 60, { height: 170, bob: 24, swing: 6 });
  mascot(scene, 'cherub', WIDTH - 170, HEIGHT - 60, {
    height: 170,
    bob: 24,
    swing: -6,
    delay: 400,
    flip: true,
  });

  sparkles(scene);
}

/** Sparkles drifting upward. */
function sparkles(scene: Phaser.Scene): void {
  const rs = seq(97);
  for (let i = 0; i < 26; i++) {
    const x = 60 + rs() * (WIDTH - 120);
    const star = scene.add.star(x, HEIGHT + 20, 4, 4, 11, 0xffe7a0, 0.9);
    scene.tweens.add({
      targets: star,
      y: -40,
      x: x + (rs() - 0.5) * 160,
      rotation: 3,
      duration: 6000 + rs() * 5000,
      delay: rs() * 6000,
      repeat: -1,
    });
  }
}

/* ----------------------------------------------------------------------- lose */

function cross(g: Phaser.GameObjects.Graphics, x: number, base: number, h: number): void {
  const w = h * 0.09;
  g.fillRect(x - w / 2, base - h, w, h + 30);
  g.fillRect(x - h * 0.3, base - h * 0.78, h * 0.6, w);
}

/** Stormy sky, a pale sun behind the clouds, the hill of Golgotha with three crosses. */
export function golgothaScene(scene: Phaser.Scene): void {
  if (paintedBackdrop(scene, RESULTS_LOSE)) {
    lightning(scene);
    return;
  }
  skyGradient(scene, 0x1a1020, 0x6b2a2a);
  scene.add.circle(240, 560, 220, 0xe08a4a, 0.18);
  scene.add.circle(240, 560, 120, 0xf0b070, 0.25);

  // Heavy clouds drifting across.
  const r = seq(13);
  for (let i = 0; i < 7; i++) {
    const cloud = scene.add.graphics({ x: r() * WIDTH, y: 60 + r() * 260 });
    for (let k = 0; k < 5; k++)
      cloud.fillStyle(0x2a1a2a, 0.55).fillCircle(k * 70 - 140, r() * 30, 60 + r() * 40);
    scene.tweens.add({
      targets: cloud,
      x: cloud.x + 300 + r() * 200,
      duration: 16000 + r() * 8000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
  }

  lightning(scene);
  golgotha(scene);
}

/** Lightning flash now and then. */
function lightning(scene: Phaser.Scene): void {
  const flash = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xfff4e0, 0);
  scene.tweens.chain({
    targets: flash,
    loop: -1,
    tweens: [
      { alpha: 0, duration: 4200 },
      { alpha: 0.18, duration: 60 },
      { alpha: 0, duration: 120 },
      { alpha: 0.12, duration: 60 },
      { alpha: 0, duration: 400 },
    ],
  });
}

function golgotha(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  // Far hills, then Golgotha on the left with the crosses (clear of the buttons).
  g.fillStyle(0x24141f, 1);
  g.fillEllipse(WIDTH - 300, HEIGHT + 40, 1100, 360);
  g.fillEllipse(900, HEIGHT + 90, 1400, 260);
  g.fillStyle(0x140b12, 1);
  g.fillEllipse(200, HEIGHT + 60, 820, 600);
  cross(g, 200, 790, 300);
  cross(g, 80, 830, 200);
  cross(g, 315, 830, 200);
}
