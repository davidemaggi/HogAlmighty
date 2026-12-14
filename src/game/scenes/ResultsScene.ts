import Phaser from 'phaser';
import { audio } from '../audio';
import { panel } from '../decor';
import { golgothaScene, heavenScene } from '../results-art';
import { freshSeed } from '../env';
import { i18n, t } from '../i18n';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';
import { button, starsText, title } from '../ui';
import type { GameData } from './GameScene';

export interface ResultsData {
  game: GameData;
  won: boolean;
  score: number;
  baseScore: number;
  stars: number;
  title: string;
  blessing: string | undefined;
  newBest: boolean;
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    audio().music(null);
    audio().play(data.won ? 'win' : 'lose');
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    if (data.won) heavenScene(this);
    else golgothaScene(this);
    const cx = WIDTH / 2;
    panel(this, cx - 640, 90, 1280, 580, 0.45);
    const tr = i18n();
    title(this, cx, 170, data.won ? t('results.win') : t('results.lose'), 120).setColor(
      css(data.won ? COLORS.gold : COLORS.pink),
    );
    this.add
      .text(cx, 290, data.title, { fontFamily: FONT, fontSize: '38px', color: css(COLORS.cream) })
      .setOrigin(0.5);

    const stars = this.add
      .text(cx, 420, starsText(data.stars), {
        fontFamily: FONT,
        fontSize: '120px',
        color: css(COLORS.gold),
        stroke: css(COLORS.ink),
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setScale(0.2);
    this.tweens.add({ targets: stars, scale: 1, duration: 500, ease: 'Back.out' });

    const extra =
      data.score !== data.baseScore ? `  ${t('results.blessed', { base: tr.number(data.baseScore) })}` : '';
    this.add
      .text(
        cx,
        540,
        `${t('results.score', { score: tr.number(data.score) })}${extra}${data.newBest ? `  · ${t('results.newBest')}` : ''}`,
        {
          fontFamily: FONT,
          fontSize: '44px',
          color: css(COLORS.cream),
          fontStyle: 'bold',
        },
      )
      .setOrigin(0.5);
    if (data.blessing) {
      this.add
        .text(cx, 610, data.blessing, { fontFamily: FONT, fontSize: '30px', color: css(COLORS.gold) })
        .setOrigin(0.5);
    }

    const g = data.game;
    const y = 760;
    if (g.mode === 'campaign') {
      const s = services();
      const day = s.campaign[g.dayIndex];
      const next = s.campaign[g.dayIndex + 1];
      if (data.won && next) {
        button(this, cx, y, t('results.next', { date: tr.date(next.month, next.day) }), () =>
          this.scene.start('Game', { mode: 'campaign', dayIndex: next.index }),
        );
      }
      button(this, cx - 470, y, t('results.retry'), () => this.scene.start('Game', g), { width: 300 });
      button(
        this,
        cx + 470,
        y,
        t('results.calendar'),
        () => this.scene.start('LevelSelect', { month: day?.month }),
        {
          width: 300,
        },
      );
    } else {
      if (data.won) {
        button(
          this,
          cx,
          y,
          t('results.descend'),
          () => this.scene.start('Game', { mode: 'endless', seed: freshSeed(), depth: g.depth + 1 }),
          {
            width: 480,
          },
        );
      } else {
        this.add
          .text(cx, 680, t('results.reached', { depth: g.depth }), {
            fontFamily: FONT,
            fontSize: '34px',
            color: css(COLORS.cream),
          })
          .setOrigin(0.5);
        button(this, cx, y, t('results.startOver'), () =>
          this.scene.start('Game', { mode: 'endless', seed: freshSeed(), depth: 1 }),
        );
      }
      button(this, cx + 470, y, t('results.menu'), () => this.scene.start('MainMenu'), { width: 300 });
    }
    this.add
      .text(cx, HEIGHT - 80, `Hog Almighty · ${t('app.tagline')}`, {
        fontFamily: FONT,
        fontSize: '24px',
        color: css(COLORS.cream),
      })
      .setOrigin(0.5)
      .setAlpha(0.4);
  }
}
