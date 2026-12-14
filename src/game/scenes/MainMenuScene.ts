import Phaser from 'phaser';
import { dayForDate, isCampaignComplete, isUnlocked } from '../../core/campaign';
import { freshSeed } from '../env';
import { languagePicker } from '../flags';
import { i18n, t } from '../i18n';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';
import { button, title } from '../ui';
import { characterTexture } from '../views';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenu');
  }

  create(): void {
    const s = services();
    const cleared = s.progress.clearedDayKeys();
    const purgatoryOpen = s.devUnlocked || isCampaignComplete(s.campaign, cleared);

    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    title(this, WIDTH / 2, 200, 'HOG ALMIGHTY', 140);
    title(this, WIDTH / 2, 320, t('app.tagline'), 52).setColor(css(COLORS.pink));

    const pig = this.add
      .image(WIDTH / 2 - 560, 260, characterTexture(this, 'pig-male', 'idle'))
      .setDisplaySize(180, 180);
    this.tweens.add({
      targets: pig,
      y: 230,
      angle: 12,
      yoyo: true,
      repeat: -1,
      duration: 900,
      ease: 'Sine.inOut',
    });
    this.add
      .image(WIDTH / 2 + 560, 270, characterTexture(this, 'robed-man', 'idle'))
      .setDisplaySize(110, 210);

    button(this, WIDTH / 2, 520, t('menu.campaign'), () => this.scene.start('LevelSelect'));
    button(
      this,
      WIDTH / 2,
      640,
      purgatoryOpen ? t('menu.endless') : `${t('menu.endless')} 🔒`,
      () => this.scene.start('Game', { mode: 'endless', seed: freshSeed(), depth: 1 }),
      { enabled: purgatoryOpen },
    );
    if (!purgatoryOpen) {
      this.add
        .text(WIDTH / 2, 710, t('menu.endlessLocked'), {
          fontFamily: FONT,
          fontSize: '26px',
          color: css(COLORS.cream),
        })
        .setOrigin(0.5)
        .setAlpha(0.7);
    }

    const today = dayForDate(s.campaign, new Date());
    if (today) {
      const open = isUnlocked(today, s.campaign, cleared);
      const tr = i18n();
      const line = today.feast
        ? t('menu.todayFeast', { name: tr.feastName(today.feast.id) })
        : t('menu.todaySaint', { name: tr.saint(today.month, today.day) });
      this.add
        .text(WIDTH / 2, 830, line, {
          fontFamily: FONT,
          fontSize: '34px',
          color: css(COLORS.gold),
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      if (open) {
        button(
          this,
          WIDTH / 2,
          920,
          t('menu.playToday'),
          () => this.scene.start('Game', { mode: 'campaign', dayIndex: today.index }),
          {
            width: 620,
            fontSize: 32,
            color: COLORS.gold,
          },
        );
      } else {
        this.add
          .text(WIDTH / 2, 885, t('menu.todayLocked'), {
            fontFamily: FONT,
            fontSize: '26px',
            color: css(COLORS.cream),
          })
          .setOrigin(0.5)
          .setAlpha(0.7);
      }
    }
    languagePicker(this, WIDTH - 40, 70);
    if (s.devUnlocked) {
      this.add.text(20, HEIGHT - 44, 'DEV UNLOCK', { fontFamily: FONT, fontSize: '24px', color: '#ff6b6b' });
    }
  }
}
