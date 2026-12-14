import Phaser from 'phaser';
import { loadBox2D } from '../../core/physics/box2d';
import { createLogger } from '../../core/util/logger';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';

const log = createLogger('boot');

/** Loads the physics engine before anything else. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const text = this.add
      .text(WIDTH / 2, HEIGHT / 2, 'Summoning the swine…', {
        fontFamily: FONT,
        fontSize: '40px',
        color: css(COLORS.cream),
      })
      .setOrigin(0.5);
    loadBox2D()
      .then(() => this.scene.start('Preload'))
      .catch((err: unknown) => {
        log.error('physics failed to load', err);
        text.setText('The physics engine failed to load.\nPlease reload the page.').setAlign('center');
      });
  }
}
