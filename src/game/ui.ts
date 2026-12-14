import Phaser from 'phaser';
import { COLORS, FONT, css } from './theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  enabled?: boolean;
  color?: number;
}

/** Simple rounded button with hover feedback. */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): Phaser.GameObjects.Container {
  const w = opts.width ?? 420;
  const h = opts.height ?? 86;
  const enabled = opts.enabled ?? true;
  const fill = enabled ? (opts.color ?? COLORS.pink) : COLORS.locked;
  const bg = scene.add.graphics();
  const draw = (hover: boolean): void => {
    bg.clear();
    bg.fillStyle(COLORS.ink, 1).fillRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 18);
    bg.fillStyle(hover ? Phaser.Display.Color.ValueToColor(fill).lighten(12).color : fill, 1);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    bg.lineStyle(4, COLORS.ink, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
  };
  draw(false);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: `${opts.fontSize ?? 38}px`,
      color: css(COLORS.ink),
      fontStyle: 'bold',
    })
    .setOrigin(0.5);
  const c = scene.add.container(x, y, [bg, text]).setSize(w, h);
  if (enabled) {
    c.setInteractive({ useHandCursor: true });
    c.on('pointerover', () => draw(true));
    c.on('pointerout', () => draw(false));
    c.on('pointerup', onClick);
  }
  return c;
}

export function title(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 64,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color: css(COLORS.cream),
      fontStyle: 'bold',
      stroke: css(COLORS.ink),
      strokeThickness: Math.max(4, size / 8),
      align: 'center',
    })
    .setOrigin(0.5);
}

export function starsText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}
