import type Phaser from 'phaser';
import { bgKey } from '../assets';
import { drawBackdrop } from './placeholders';
import { COLORS, HEIGHT, WIDTH } from './theme';
import { characterArt, characterTexture } from './views';

/**
 * Menu decorations: season backdrop, drifting clouds and bobbing characters.
 * Pure view code; everything falls back to procedural drawing when art is missing.
 */

/** Full-screen season backdrop (world 1..5) with an optional ink veil for legibility. */
export function sceneBackdrop(
  scene: Phaser.Scene,
  world: number,
  veil = 0.25,
): Phaser.GameObjects.GameObject[] {
  const key = bgKey(world);
  const parts: Phaser.GameObjects.GameObject[] = [];
  if (scene.textures.exists(key)) {
    const img = scene.add.image(WIDTH / 2, HEIGHT / 2, key).setDepth(-100);
    img.setScale(Math.max(WIDTH / img.width, HEIGHT / img.height));
    parts.push(img);
  } else {
    parts.push(drawBackdrop(scene, world, WIDTH, HEIGHT - 160));
  }
  if (veil > 0)
    parts.push(scene.add.rectangle(0, 0, WIDTH, HEIGHT, COLORS.ink, veil).setOrigin(0).setDepth(-90));
  return parts;
}

function cloudTexture(scene: Phaser.Scene): string {
  const key = 'ph:decor:cloud';
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(110, 70, 160, 70);
  g.fillCircle(70, 55, 38);
  g.fillCircle(120, 40, 46);
  g.fillCircle(160, 58, 32);
  g.generateTexture(key, 220, 110);
  g.destroy();
  return key;
}

/** A few clouds slowly crossing the top of the screen (fixed layout, no randomness). */
export function driftingClouds(scene: Phaser.Scene, count = 4, maxY = 260): void {
  const key = cloudTexture(scene);
  for (let i = 0; i < count; i++) {
    const y = 50 + ((i * 97) % Math.max(1, maxY - 50));
    const scale = 0.6 + ((i * 37) % 50) / 100;
    const cloud = scene.add
      .image(((i * 547) % WIDTH) - 100, y, key)
      .setScale(scale)
      .setAlpha(0.75)
      .setDepth(-80);
    const speed = 14 + ((i * 11) % 12); // px/s
    const travel = (x: number): void => {
      scene.tweens.add({
        targets: cloud,
        x: WIDTH + 200,
        duration: ((WIDTH + 200 - x) / speed) * 1000,
        onComplete: () => {
          cloud.x = -240;
          travel(-240);
        },
      });
    };
    travel(cloud.x);
  }
}

export interface MascotOptions {
  height: number;
  /** Bob amplitude in px; 0 disables. */
  bob?: number;
  /** Swing angle in degrees. */
  swing?: number;
  delay?: number;
  flip?: boolean;
}

/** A character standing with its feet at (x, y), gently bobbing. */
export function mascot(
  scene: Phaser.Scene,
  id: string,
  x: number,
  y: number,
  opts: MascotOptions,
): Phaser.GameObjects.Image {
  const art = characterArt(id);
  const img = scene.add.image(x, y, characterTexture(scene, id, 'idle')).setOrigin(0.5, 1);
  const scale = opts.height / art.height;
  img.setDisplaySize(art.width * scale, art.height * scale).setFlipX(opts.flip ?? false);
  const bob = opts.bob ?? 10;
  if (bob > 0 || opts.swing) {
    scene.tweens.add({
      targets: img,
      y: y - bob,
      angle: opts.swing ?? 0,
      yoyo: true,
      repeat: -1,
      duration: 700 + ((x * 13) % 400),
      delay: opts.delay ?? 0,
      ease: 'Sine.inOut',
    });
  }
  return img;
}

/** Translucent rounded panel used behind text and grids over busy backdrops. */
export function panel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.55,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(COLORS.ink, alpha).fillRoundedRect(x, y, w, h, 24);
  return g;
}
