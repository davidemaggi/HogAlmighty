import type Phaser from 'phaser';
import { audio } from './audio';
import { t } from './i18n';
import { COLORS, css, FONT } from './theme';

/**
 * Speaker button that mutes/unmutes all audio (persisted). Also bound to the M key.
 * Browsers keep audio silent until the first tap or click: until then the button shows muted and,
 * with `hint`, a pulsing "tap to enable audio" label sits to its left.
 */
export function soundToggle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size = 64,
  hint = false,
): Phaser.GameObjects.Container {
  const container = scene.add.container(x, y);
  const g = scene.add.graphics();
  container.add(g);
  const draw = (): void => {
    const on = audio().enabled && audio().unlocked;
    const s = size / 64;
    g.clear();
    g.fillStyle(COLORS.ink, 0.6).fillRoundedRect(-size / 2, -size / 2, size, size, 12 * s);
    g.lineStyle(3, on ? COLORS.gold : COLORS.cream, 1).strokeRoundedRect(
      -size / 2,
      -size / 2,
      size,
      size,
      12 * s,
    );
    g.fillStyle(COLORS.cream, 1);
    g.fillRect(-20 * s, -8 * s, 10 * s, 16 * s);
    g.fillTriangle(-12 * s, -8 * s, 4 * s, -20 * s, 4 * s, 20 * s);
    g.fillTriangle(-12 * s, -8 * s, 4 * s, 20 * s, -12 * s, 8 * s);
    if (on) {
      g.lineStyle(4 * s, COLORS.cream, 1);
      g.beginPath();
      g.arc(4 * s, 0, 10 * s, -0.8, 0.8);
      g.strokePath();
      g.beginPath();
      g.arc(4 * s, 0, 18 * s, -0.8, 0.8);
      g.strokePath();
    } else {
      g.lineStyle(5 * s, COLORS.pink, 1);
      g.lineBetween(10 * s, -10 * s, 24 * s, 10 * s);
      g.lineBetween(24 * s, -10 * s, 10 * s, 10 * s);
    }
  };
  const toggle = (): void => {
    // The tap that unlocked audio means "turn it on"; only later taps toggle.
    const first = !audio().unlocked || audio().justUnlocked;
    audio().unlock();
    audio().setEnabled(first ? true : !audio().enabled);
    draw();
  };
  draw();

  let label: Phaser.GameObjects.Text | null = null;
  if (hint && !audio().unlocked) {
    label = scene.add
      .text(x - size / 2 - 16, y, t('audio.tapToEnable'), {
        fontFamily: FONT,
        fontSize: '26px',
        color: css(COLORS.cream),
        stroke: css(COLORS.ink),
        strokeThickness: 6,
      })
      .setOrigin(1, 0.5);
    scene.tweens.add({ targets: label, alpha: 0.45, duration: 700, yoyo: true, repeat: -1 });
  }
  const off = audio().onUnlock(() => {
    label?.destroy();
    label = null;
    draw();
  });
  scene.events.once('shutdown', off);
  container.setSize(size, size).setInteractive({ useHandCursor: true });
  container.on('pointerup', toggle);
  const key = scene.input.keyboard?.on('keydown-M', toggle);
  scene.events.once('shutdown', () => key?.off('keydown-M', toggle));
  return container;
}
