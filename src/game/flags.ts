import type Phaser from 'phaser';
import { LOCALES, type Locale } from '../core/i18n';
import { i18n, setLocale } from './i18n';
import { COLORS } from './theme';

const FLAG_W = 96;
const FLAG_H = 64;
/** Drawn at 2× like the other placeholders. */
const RES = 2;

function flagKey(locale: Locale): string {
  return `ph:flag:${locale}`;
}

function drawItaly(g: Phaser.GameObjects.Graphics, w: number, h: number): void {
  g.fillStyle(0x009246, 1).fillRect(0, 0, w / 3, h);
  g.fillStyle(0xffffff, 1).fillRect(w / 3, 0, w / 3, h);
  g.fillStyle(0xce2b37, 1).fillRect((2 * w) / 3, 0, w / 3, h);
}

/** Union Jack, simplified (no counterchanged saltire); generateTexture clips the diagonals. */
function drawUnitedKingdom(g: Phaser.GameObjects.Graphics, w: number, h: number): void {
  g.fillStyle(0x012169, 1).fillRect(0, 0, w, h);
  g.lineStyle(h * 0.2, 0xffffff, 1)
    .lineBetween(0, 0, w, h)
    .lineBetween(w, 0, 0, h);
  g.lineStyle(h * 0.08, 0xc8102e, 1)
    .lineBetween(0, 0, w, h)
    .lineBetween(w, 0, 0, h);
  g.fillStyle(0xffffff, 1)
    .fillRect(w / 2 - h / 6, 0, h / 3, h)
    .fillRect(0, h / 3, w, h / 3);
  g.fillStyle(0xc8102e, 1)
    .fillRect(w / 2 - h / 10, 0, h / 5, h)
    .fillRect(0, h * 0.4, w, h / 5);
}

function ensureFlagTextures(scene: Phaser.Scene): void {
  for (const locale of LOCALES) {
    const key = flagKey(locale);
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({}, false);
    const w = FLAG_W * RES;
    const h = FLAG_H * RES;
    if (locale === 'it') drawItaly(g, w, h);
    else drawUnitedKingdom(g, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
  }
}

/**
 * Row of flag buttons, right-aligned at (x, y). The active language is highlighted;
 * picking another one saves it and restarts the scene so every label is redrawn.
 */
export function languagePicker(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  ensureFlagTextures(scene);
  const gap = 24;
  const container = scene.add.container(x, y);
  [...LOCALES].reverse().forEach((locale, i) => {
    const cx = -FLAG_W / 2 - i * (FLAG_W + gap);
    const active = i18n().locale === locale;
    const frame = scene.add.graphics();
    frame
      .lineStyle(active ? 6 : 3, active ? COLORS.gold : COLORS.ink, 1)
      .strokeRoundedRect(cx - FLAG_W / 2 - 4, -FLAG_H / 2 - 4, FLAG_W + 8, FLAG_H + 8, 8);
    const flag = scene.add
      .image(cx, 0, flagKey(locale))
      .setDisplaySize(FLAG_W, FLAG_H)
      .setAlpha(active ? 1 : 0.55);
    container.add([frame, flag]);
    if (!active) {
      flag.setInteractive({ useHandCursor: true });
      flag.on('pointerover', () => flag.setAlpha(0.9));
      flag.on('pointerout', () => flag.setAlpha(0.55));
      flag.on('pointerup', () => {
        setLocale(locale);
        scene.scene.restart();
      });
    }
  });
  return container;
}
