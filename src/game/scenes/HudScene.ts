import Phaser from 'phaser';
import { soundToggle } from '../sound-toggle';
import { i18n, t } from '../i18n';
import { COLORS, FONT, WIDTH, css } from '../theme';
import { button } from '../ui';
import type { GameScene } from './GameScene';

/** Screen-space overlay for the Game scene (the world camera is zoomed). */
export class HudScene extends Phaser.Scene {
  private game_!: GameScene;
  private titleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private pigsText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private bannerShown = false;

  constructor() {
    super('Hud');
  }

  init(data: { game: GameScene }): void {
    this.game_ = data.game;
    this.bannerShown = false;
  }

  create(): void {
    const style = {
      fontFamily: FONT,
      color: css(COLORS.cream),
      stroke: css(COLORS.ink),
      strokeThickness: 6,
      fontStyle: 'bold',
    };
    this.titleText = this.add.text(30, 22, '', { ...style, fontSize: '34px' });
    this.scoreText = this.add.text(WIDTH - 30, 22, '', { ...style, fontSize: '48px' }).setOrigin(1, 0);
    this.pigsText = this.add.text(WIDTH - 30, 84, '', { ...style, fontSize: '28px' }).setOrigin(1, 0);
    this.hint = this.add.text(WIDTH / 2, 1040, '', { ...style, fontSize: '28px' }).setOrigin(0.5);
    soundToggle(this, WIDTH - 500, 1025);
    button(this, WIDTH - 330, 1025, t('hud.retry'), () => this.game_.restart(), {
      width: 220,
      height: 64,
      fontSize: 26,
    });
    button(this, WIDTH - 110, 1025, t('hud.back'), () => this.game_.leave(), {
      width: 160,
      height: 64,
      fontSize: 26,
    });
  }

  override update(): void {
    const s = this.game_.hudState();
    if (!s) return;
    this.titleText.setText(`${s.title}\n${s.subtitle}`);
    this.scoreText.setText(i18n().number(s.score));
    const next = s.nextPig ? ` · ${t('hud.next', { pig: s.nextPig })}` : '';
    this.pigsText.setText(`${t('hud.pigsLeft', { count: s.pigsLeft })}${next}`);
    this.hint.setText(s.canUseAbility ? t('hud.ability') : '');
    if (s.blessing && !this.bannerShown) {
      this.bannerShown = true;
      this.showBanner(s.blessing.banner, s.blessing.scoreMultiplier);
    }
  }

  private showBanner(text: string, multiplier: number): void {
    const banner = this.add
      .text(WIDTH / 2, 170, `✨ ${text} ✨\n${t('hud.blessingScore', { multiplier })}`, {
        fontFamily: FONT,
        fontSize: '38px',
        color: css(COLORS.gold),
        stroke: css(COLORS.ink),
        strokeThickness: 7,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.chain({
      targets: banner,
      tweens: [
        { alpha: 1, y: 200, duration: 500 },
        { alpha: 1, duration: 2600 },
        { alpha: 0, duration: 600 },
      ],
      onComplete: () => banner.destroy(),
    });
  }
}
