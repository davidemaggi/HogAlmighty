import Phaser from 'phaser';
import { bgKey } from '../../assets';
import { HEIGHT, WIDTH } from '../theme';
import type { GameScene } from './GameScene';

/** How far the painting shifts and grows with the camera (fraction of the world movement). */
const PARALLAX = 0.06;
const ZOOM_PARALLAX = 0.12;
/** Extra size beyond "cover" so the parallax never shows an edge. */
const MARGIN = 1.1;

/**
 * The season painting behind the Game scene, in screen space: framed like the menus ("cover"
 * of the screen) whatever the level width or camera zoom, with a gentle parallax so it still
 * feels part of the world. Rendered below Game because it comes first in the scene list.
 */
export class BackdropScene extends Phaser.Scene {
  private game_!: GameScene;
  private img?: Phaser.GameObjects.Image;
  private baseScale = 1;

  constructor() {
    super('Backdrop');
  }

  init(data: { game: GameScene; world: number }): void {
    this.game_ = data.game;
    this.img = undefined;
  }

  create(data: { game: GameScene; world: number }): void {
    const key = bgKey(data.world);
    if (!this.textures.exists(key)) return;
    this.img = this.add.image(WIDTH / 2, HEIGHT / 2, key);
    this.baseScale = Math.max(WIDTH / this.img.width, HEIGHT / this.img.height) * MARGIN;
    this.img.setScale(this.baseScale);
  }

  override update(): void {
    if (!this.img) return;
    const v = this.game_.backdropView();
    const k = this.baseScale * (1 + (v.zoomRatio - 1) * ZOOM_PARALLAX);
    this.img.setScale(k);
    const slackX = (this.img.displayWidth - WIDTH) / 2;
    const slackY = (this.img.displayHeight - HEIGHT) / 2;
    const dx = Phaser.Math.Clamp(-v.dx * PARALLAX, -slackX, slackX);
    const dy = Phaser.Math.Clamp(-v.dy * PARALLAX, -slackY, slackY);
    this.img.setPosition(WIDTH / 2 + dx, HEIGHT / 2 + dy);
  }
}
