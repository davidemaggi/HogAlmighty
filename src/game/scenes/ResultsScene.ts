import Phaser from 'phaser';
import { freshSeed } from '../env';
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
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    const cx = WIDTH / 2;
    title(this, cx, 170, data.won ? 'HALLELUJAH!' : 'SMITED', 120).setColor(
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

    const extra = data.score !== data.baseScore ? `  (${data.baseScore.toLocaleString()} × blessing)` : '';
    this.add
      .text(cx, 540, `Score ${data.score.toLocaleString()}${extra}${data.newBest ? '  · NEW BEST' : ''}`, {
        fontFamily: FONT,
        fontSize: '44px',
        color: css(COLORS.cream),
        fontStyle: 'bold',
      })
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
        button(this, cx, y, `Next: ${next.month}/${next.day}`, () =>
          this.scene.start('Game', { mode: 'campaign', dayIndex: next.index }),
        );
      }
      button(this, cx - 470, y, 'Retry', () => this.scene.start('Game', g), { width: 300 });
      button(this, cx + 470, y, 'Calendar', () => this.scene.start('LevelSelect', { month: day?.month }), {
        width: 300,
      });
    } else {
      if (data.won) {
        button(
          this,
          cx,
          y,
          'Descend deeper',
          () => this.scene.start('Game', { mode: 'endless', seed: freshSeed(), depth: g.depth + 1 }),
          {
            width: 480,
          },
        );
      } else {
        this.add
          .text(cx, 680, `Reached circle ${g.depth}`, {
            fontFamily: FONT,
            fontSize: '34px',
            color: css(COLORS.cream),
          })
          .setOrigin(0.5);
        button(this, cx, y, 'Start over', () =>
          this.scene.start('Game', { mode: 'endless', seed: freshSeed(), depth: 1 }),
        );
      }
      button(this, cx + 470, y, 'Menu', () => this.scene.start('MainMenu'), { width: 300 });
    }
    this.add
      .text(cx, HEIGHT - 80, 'Hog Almighty · Swine Intervention', {
        fontFamily: FONT,
        fontSize: '24px',
        color: css(COLORS.cream),
      })
      .setOrigin(0.5)
      .setAlpha(0.4);
  }
}
