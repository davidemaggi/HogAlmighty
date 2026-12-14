import Phaser from 'phaser';
import type { CharacterArt } from '../assets';
import type { BlockDef, Material } from '../core/data/schemas';
import { COLORS, WORLD_PALETTE } from './theme';

/**
 * Procedural placeholder art. Every texture chain ends in a `ph:` key; these
 * functions draw it on demand so the game is fully playable with zero art files.
 * Textures are drawn at 2× for crispness and displayed at game size.
 */

const RES = 2;

type G = Phaser.GameObjects.Graphics;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): string {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, Math.ceil(w), Math.ceil(h));
  g.destroy();
  return key;
}

const shade = (c: number, pct: number): number =>
  pct >= 0
    ? Phaser.Display.Color.ValueToColor(c).lighten(pct).color
    : Phaser.Display.Color.ValueToColor(c).darken(-pct).color;

const PIG_COLORS: Record<string, { body: number; snout: number }> = {
  'pig-male': { body: 0xf38fa6, snout: 0xe0607e },
  'pig-female': { body: 0xf7a8bb, snout: 0xe4728f },
  hog: { body: 0xb5764a, snout: 0x8a5432 },
  boar: { body: 0x5a3d33, snout: 0x3c2822 },
};

const ROBE_COLORS: Record<string, number> = {
  'robed-man': 0xc9a26b,
  'robed-woman': 0x5b7fc4,
  'boss-joseph': 0x8a5a2b,
  'boss-mary': 0x2f4f9e,
  'boss-jesus': 0xf3ede0,
  'boss-angel': 0xe7c768,
  'boss-magi': 0x7a3fa0,
  'boss-jesus-child': 0xfff4e0,
};

function eyes(g: G, cx: number, cy: number, r: number, state: string): void {
  const dx = r * 1.1;
  for (const sx of [-1, 1]) {
    const ex = cx + sx * dx;
    if (state === 'defeated') {
      g.lineStyle(Math.max(2, r * 0.35), COLORS.ink, 1);
      g.lineBetween(ex - r * 0.6, cy - r * 0.6, ex + r * 0.6, cy + r * 0.6);
      g.lineBetween(ex - r * 0.6, cy + r * 0.6, ex + r * 0.6, cy - r * 0.6);
    } else {
      g.fillStyle(COLORS.cream, 1).fillCircle(ex, cy, r);
      g.fillStyle(COLORS.ink, 1).fillCircle(ex + r * 0.25, cy, r * 0.45);
    }
  }
}

function bruise(g: G, x: number, y: number, s: number): void {
  g.lineStyle(Math.max(2, s * 0.12), 0x7a2d4a, 0.9);
  g.lineBetween(x - s * 0.5, y - s * 0.3, x + s * 0.4, y + s * 0.35);
  g.lineBetween(x - s * 0.1, y - s * 0.5, x - s * 0.3, y + s * 0.4);
}

function drawPig(g: G, id: string, w: number, h: number, state: string): void {
  const c = PIG_COLORS[id] ?? { body: COLORS.pink, snout: 0xe0607e };
  const body = state === 'defeated' ? shade(c.body, -25) : c.body;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 3 * RES;
  g.fillStyle(COLORS.ink, 1).fillCircle(cx, cy, r + 2 * RES);
  g.fillStyle(body, 1).fillCircle(cx, cy, r);
  g.fillStyle(shade(body, -12), 1).fillCircle(cx + r * 0.2, cy + r * 0.25, r * 0.7);
  g.fillStyle(body, 1).fillCircle(cx - r * 0.08, cy - r * 0.08, r * 0.78);
  // ears
  g.fillStyle(shade(body, -10), 1);
  g.fillTriangle(cx - r * 0.6, cy - r * 0.6, cx - r * 0.15, cy - r * 0.95, cx - r * 0.25, cy - r * 0.45);
  g.fillTriangle(cx + r * 0.1, cy - r * 0.7, cx + r * 0.55, cy - r * 0.95, cx + r * 0.45, cy - r * 0.45);
  // snout
  g.fillStyle(c.snout, 1).fillEllipse(cx + r * 0.45, cy + r * 0.12, r * 0.62, r * 0.46);
  g.fillStyle(COLORS.ink, 1)
    .fillCircle(cx + r * 0.36, cy + r * 0.12, r * 0.07)
    .fillCircle(cx + r * 0.56, cy + r * 0.12, r * 0.07);
  eyes(g, cx - r * 0.05, cy - r * 0.22, r * 0.16, state);
  if (id === 'boar') {
    g.fillStyle(COLORS.cream, 1);
    g.fillTriangle(cx + r * 0.2, cy + r * 0.35, cx + r * 0.3, cy + r * 0.35, cx + r * 0.15, cy + r * 0.05);
    g.fillTriangle(cx + r * 0.62, cy + r * 0.35, cx + r * 0.72, cy + r * 0.35, cx + r * 0.78, cy + r * 0.05);
  }
  if (id === 'pig-female') {
    g.fillStyle(0xd62f4a, 1);
    g.fillTriangle(cx - r * 0.2, cy - r * 0.95, cx - r * 0.55, cy - r * 1.1, cx - r * 0.55, cy - r * 0.75);
    g.fillTriangle(cx - r * 0.2, cy - r * 0.95, cx + r * 0.15, cy - r * 1.1, cx + r * 0.15, cy - r * 0.75);
  }
  if (state === 'damaged') bruise(g, cx - r * 0.35, cy + r * 0.3, r * 0.4);
}

function drawRobed(g: G, id: string, w: number, h: number, state: string): void {
  const robe0 = ROBE_COLORS[id] ?? 0xb8a07a;
  const robe = state === 'defeated' ? shade(robe0, -30) : robe0;
  const boss = id.startsWith('boss-');
  const headR = Math.min(w * 0.3, h * 0.17);
  const top = headR * 2;
  // halo
  g.lineStyle(3 * RES, COLORS.gold, state === 'defeated' ? 0.3 : 1);
  g.strokeEllipse(w / 2, top * 0.3, headR * 1.6, headR * 0.5);
  // robe
  g.fillStyle(COLORS.ink, 1).fillRoundedRect(
    w * 0.1 - RES,
    top - RES,
    w * 0.8 + 2 * RES,
    h - top - 2 * RES,
    w * 0.25,
  );
  g.fillStyle(robe, 1).fillRoundedRect(w * 0.1, top, w * 0.8, h - top - 4 * RES, w * 0.25);
  g.fillStyle(shade(robe, -15), 1).fillRect(w * 0.55, top + h * 0.1, w * 0.3, h - top - h * 0.18);
  if (boss) {
    g.fillStyle(COLORS.gold, 1).fillRect(w * 0.1, top + (h - top) * 0.35, w * 0.8, 4 * RES);
  }
  // head
  g.fillStyle(COLORS.ink, 1).fillCircle(w / 2, top, headR + RES);
  g.fillStyle(0xf1c9a5, 1).fillCircle(w / 2, top, headR);
  if (id === 'robed-woman' || id === 'boss-mary') {
    g.fillStyle(shade(robe, 10), 1).fillEllipse(w / 2, top - headR * 0.4, headR * 2.3, headR * 1.3);
  } else {
    g.fillStyle(0x6b4a2b, 1).fillEllipse(w / 2, top + headR * 0.75, headR * 1.3, headR * 0.7); // beard
  }
  eyes(g, w / 2 - headR * 0.15, top - headR * 0.05, headR * 0.22, state);
  if (state === 'damaged') bruise(g, w * 0.4, top + h * 0.25, w * 0.3);
}

function drawCherub(g: G, w: number, h: number, state: string): void {
  const cx = w / 2;
  const cy = h * 0.55;
  const r = Math.min(w, h) * 0.38;
  g.fillStyle(COLORS.cream, 1)
    .fillEllipse(cx - r * 0.9, cy - r * 0.2, r * 0.9, r * 0.6)
    .fillEllipse(cx + r * 0.9, cy - r * 0.2, r * 0.9, r * 0.6);
  g.fillStyle(COLORS.ink, 1).fillCircle(cx, cy, r + RES);
  g.fillStyle(state === 'defeated' ? 0xc9a58f : 0xf6d2b8, 1).fillCircle(cx, cy, r);
  g.lineStyle(2 * RES, COLORS.gold, 1).strokeEllipse(cx, cy - r * 1.15, r * 1.1, r * 0.35);
  eyes(g, cx, cy - r * 0.1, r * 0.2, state);
  if (state === 'damaged') bruise(g, cx + r * 0.3, cy + r * 0.3, r * 0.4);
}

function drawGod(g: G, w: number, h: number, state: string): void {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 4 * RES;
  g.fillStyle(COLORS.gold, state === 'defeated' ? 0.3 : 0.6).fillCircle(cx, cy, r);
  g.fillStyle(COLORS.cream, 1).fillCircle(cx, cy, r * 0.75);
  g.fillStyle(COLORS.cream, 1).fillEllipse(cx, cy + r * 0.45, r * 0.9, r * 0.7);
  eyes(g, cx, cy - r * 0.2, r * 0.12, state);
}

export function characterPlaceholder(
  scene: Phaser.Scene,
  key: string,
  art: CharacterArt,
  state: string,
): string {
  const w = art.width * RES;
  const h = art.height * RES;
  return make(scene, key, w, h, (g) => {
    if (art.id in PIG_COLORS) drawPig(g, art.id, w, h, state);
    else if (art.id === 'cherub') drawCherub(g, w, h, state);
    else if (art.id === 'boss-god') drawGod(g, w, h, state);
    else drawRobed(g, art.id, w, h, state);
  });
}

export function blockPlaceholder(
  scene: Phaser.Scene,
  key: string,
  def: BlockDef,
  material: Material | undefined,
  state: string,
): string {
  const w = def.widthPx * RES;
  const h = def.heightPx * RES;
  const base = material?.color ?? 0xaaaaaa;
  const fill = state === 'damaged' ? shade(base, -15) : base;
  const alpha = material?.id === 'glass' ? 0.75 : 1;
  const line = 2 * RES;
  return make(scene, key, w, h, (g) => {
    g.fillStyle(fill, alpha).lineStyle(line, COLORS.ink, 1);
    if (def.shape === 'circle') {
      const r = Math.min(w, h) / 2 - line;
      g.fillCircle(w / 2, h / 2, r).strokeCircle(w / 2, h / 2, r);
    } else if (def.shape === 'triangle') {
      g.fillTriangle(w / 2, line, w - line, h - line, line, h - line);
      g.strokeTriangle(w / 2, line, w - line, h - line, line, h - line);
    } else {
      g.fillRect(0, 0, w, h).strokeRect(line / 2, line / 2, w - line, h - line);
      g.fillStyle(shade(fill, 18), alpha).fillRect(line, line, w - 2 * line, Math.min(h * 0.18, 6 * RES));
      if (material?.id === 'wood') {
        g.lineStyle(RES, shade(base, -25), 0.6);
        const horizontal = w >= h;
        for (let i = 1; i < 3; i++) {
          if (horizontal) g.lineBetween(w * 0.05, (h * i) / 3, w * 0.95, (h * i) / 3);
          else g.lineBetween((w * i) / 3, h * 0.05, (w * i) / 3, h * 0.95);
        }
      }
    }
    if (state === 'damaged') {
      g.lineStyle(1.5 * RES, COLORS.ink, 0.8);
      g.lineBetween(w * 0.3, h * 0.2, w * 0.5, h * 0.55);
      g.lineBetween(w * 0.5, h * 0.55, w * 0.42, h * 0.85);
      g.lineBetween(w * 0.5, h * 0.55, w * 0.72, h * 0.6);
    }
  });
}

/** Procedural backdrop when `bg:world-N` is missing. Drawn directly, not as a texture. */
export function drawBackdrop(
  scene: Phaser.Scene,
  world: number,
  width: number,
  groundY: number,
): Phaser.GameObjects.Graphics {
  const p = WORLD_PALETTE[world] ?? WORLD_PALETTE[1]!;
  const g = scene.add.graphics().setDepth(-100);
  g.fillGradientStyle(p.skyTop, p.skyTop, p.skyBottom, p.skyBottom, 1);
  g.fillRect(-2000, -1000, width + 4000, groundY + 1000);
  g.fillStyle(p.hills, 1);
  for (let x = -400; x < width + 600; x += 520) {
    g.fillEllipse(x, groundY + 40, 900, 360 + ((x * 37) % 140));
  }
  return g;
}

/** Placeholder slingshot halves (back fork and front fork). */
export function slingshotPlaceholders(scene: Phaser.Scene): { back: string; front: string } {
  const w = 60 * RES;
  const h = 190 * RES;
  const wood = 0x7a4a26;
  const draw = (front: boolean) => (g: G) => {
    g.lineStyle(14 * RES, COLORS.ink, 1);
    g.lineBetween(w / 2, h, w / 2, h * 0.45);
    g.lineBetween(w / 2, h * 0.45, front ? w * 0.15 : w * 0.85, h * 0.05);
    g.lineStyle(9 * RES, front ? wood : shade(wood, -20), 1);
    g.lineBetween(w / 2, h - 3 * RES, w / 2, h * 0.45);
    g.lineBetween(w / 2, h * 0.45, front ? w * 0.15 : w * 0.85, h * 0.05);
  };
  return {
    back: make(scene, 'ph:ui:slingshot-back', w, h, draw(false)),
    front: make(scene, 'ph:ui:slingshot-front', w, h, draw(true)),
  };
}

export const PLACEHOLDER_RES = RES;
