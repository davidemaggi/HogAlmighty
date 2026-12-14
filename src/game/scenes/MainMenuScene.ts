import Phaser from 'phaser';
import { audio } from '../audio';
import { soundToggle } from '../sound-toggle';
import { dayForDate, isCampaignComplete, worldOfMonth } from '../../core/campaign';
import { driftingClouds, mascot, panel, sceneBackdrop } from '../decor';
import { freshSeed } from '../env';
import { languagePicker } from '../flags';
import { i18n, t } from '../i18n';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';
import { button, title } from '../ui';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenu');
  }

  create(): void {
    const s = services();
    const cleared = s.progress.clearedDayKeys();
    const purgatoryOpen = s.devUnlocked || isCampaignComplete(s.campaign, cleared);

    audio().music('menu');
    const now = new Date();
    const today = dayForDate(s.campaign, now);
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    sceneBackdrop(this, worldOfMonth(now.getMonth() + 1), 0.2);
    driftingClouds(this, 5, 300);
    title(this, WIDTH / 2, 170, 'HOG ALMIGHTY', 140);
    title(this, WIDTH / 2, 285, t('app.tagline'), 52).setColor(css(COLORS.pink));

    // The cast: pigs on the left, the robed faithful (and today's boss) on the right.
    const ground = HEIGHT - 40;
    mascot(this, 'pig-male', 230, ground, { height: 170, bob: 26, swing: 10 });
    mascot(this, 'pig-female', 420, ground, { height: 140, bob: 18, swing: -8, delay: 250 });
    mascot(this, 'hog', 120, ground - 230, { height: 120, bob: 14, delay: 500 });
    mascot(this, 'robed-man', WIDTH - 400, ground, { height: 230, bob: 4, flip: true });
    mascot(this, 'robed-woman', WIDTH - 230, ground, { height: 215, bob: 4, delay: 300, flip: true });
    mascot(this, 'cherub', WIDTH - 160, ground - 330, { height: 110, bob: 22, swing: 6, delay: 150 });
    if (today?.feast)
      mascot(this, today.feast.bossId, WIDTH - 600, ground, { height: 300, bob: 6, flip: true });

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
          stroke: css(COLORS.ink),
          strokeThickness: 6,
        })
        .setOrigin(0.5);
    }

    if (today) {
      const tr = i18n();
      panel(this, WIDTH / 2 - 520, 780, 1040, 210, 0.6);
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
      button(
        this,
        WIDTH / 2,
        920,
        t('menu.playToday'),
        () => this.scene.start('Game', { mode: 'campaign', dayIndex: today.index }),
        { width: 620, fontSize: 32, color: COLORS.gold },
      );
    }
    languagePicker(this, WIDTH - 40, 70);
    soundToggle(this, WIDTH - 340, 70, 64, true);
    if (s.devUnlocked) {
      this.add.text(20, HEIGHT - 44, 'DEV UNLOCK', { fontFamily: FONT, fontSize: '24px', color: '#ff6b6b' });
    }
  }
}
