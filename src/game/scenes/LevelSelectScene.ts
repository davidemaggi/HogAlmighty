import Phaser from 'phaser';
import { unlockedThrough, type CampaignDay } from '../../core/campaign';
import { i18n, t } from '../i18n';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';
import { button, starsText, title } from '../ui';

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const CELL_W = 210;
const CELL_H = 112;
const GRID_X = (WIDTH - CELL_W * 7) / 2;
const GRID_Y = 250;

/** The campaign calendar: one month per page, days unlock in sequence. */
export class LevelSelectScene extends Phaser.Scene {
  private month = 1;
  private page!: Phaser.GameObjects.Container;
  private info!: Phaser.GameObjects.Text;

  constructor() {
    super('LevelSelect');
  }

  init(data: { month?: number }): void {
    const s = services();
    const frontier = s.campaign[unlockedThrough(s.campaign, s.progress.clearedDayKeys())];
    this.month = data.month ?? frontier?.month ?? 1;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    this.page = this.add.container(0, 0);
    this.info = this.add
      .text(WIDTH / 2, HEIGHT - 130, '', {
        fontFamily: FONT,
        fontSize: '32px',
        color: css(COLORS.cream),
        align: 'center',
      })
      .setOrigin(0.5);
    button(this, 170, HEIGHT - 70, t('select.back'), () => this.scene.start('MainMenu'), {
      width: 260,
      height: 70,
      fontSize: 30,
    });
    button(this, 120, 140, '‹', () => this.show(this.month - 1), { width: 110, height: 90, fontSize: 60 });
    button(this, WIDTH - 120, 140, '›', () => this.show(this.month + 1), {
      width: 110,
      height: 90,
      fontSize: 60,
    });
    this.input.keyboard?.on('keydown-LEFT', () => this.show(this.month - 1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.show(this.month + 1));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MainMenu'));
    this.show(this.month);
  }

  private show(month: number): void {
    this.month = ((month - 1 + 12) % 12) + 1;
    this.page.removeAll(true);
    const s = services();
    const cleared = s.progress.clearedDayKeys();
    const through = s.devUnlocked ? s.campaign.length - 1 : unlockedThrough(s.campaign, cleared);
    const tr = i18n();
    const firstDay = s.campaign.find((d) => d.month === this.month);

    this.page.add(title(this, WIDTH / 2, 110, capitalize(tr.monthName(this.month)), 76));
    this.page.add(
      this.add
        .text(
          WIDTH / 2,
          180,
          firstDay ? t('select.world', { world: firstDay.world, season: tr.seasonName(firstDay.world) }) : '',
          {
            fontFamily: FONT,
            fontSize: '30px',
            color: css(COLORS.gold),
          },
        )
        .setOrigin(0.5),
    );
    tr.weekdays().forEach((d, i) =>
      this.page.add(
        this.add
          .text(GRID_X + CELL_W * i + CELL_W / 2, GRID_Y - 22, d, {
            fontFamily: FONT,
            fontSize: '24px',
            color: css(COLORS.cream),
          })
          .setOrigin(0.5)
          .setAlpha(0.6),
      ),
    );

    // Weekday layout follows the current year; 29 Feb is always a campaign day.
    const firstWeekday = (new Date(s.year, this.month - 1, 1).getDay() + 6) % 7;
    const days = s.campaign.filter((d) => d.month === this.month);
    days.forEach((day, i) => {
      const slot = firstWeekday + i;
      const x = GRID_X + (slot % 7) * CELL_W;
      const y = GRID_Y + Math.floor(slot / 7) * CELL_H;
      this.page.add(this.cell(day, x, y, day.index <= through));
    });
    this.info.setText(t('select.pick'));
  }

  private cell(day: CampaignDay, x: number, y: number, unlocked: boolean): Phaser.GameObjects.Container {
    const s = services();
    const record = s.progress.record(day.levelId);
    const cleared = s.progress.clearedDayKeys().has(day.key);
    const today = new Date();
    const isToday = today.getMonth() + 1 === day.month && today.getDate() === day.day;
    const w = CELL_W - 10;
    const h = CELL_H - 10;
    const fill = !unlocked ? COLORS.locked : day.feast ? COLORS.gold : cleared ? 0x8fc27a : COLORS.cream;

    const g = this.add.graphics();
    g.fillStyle(fill, 1).fillRoundedRect(0, 0, w, h, 14);
    g.lineStyle(isToday ? 6 : 3, isToday ? COLORS.pink : COLORS.ink, 1).strokeRoundedRect(0, 0, w, h, 14);
    const parts: Phaser.GameObjects.GameObject[] = [g];
    const ink = css(COLORS.ink);
    parts.push(
      this.add.text(12, 6, String(day.day), {
        fontFamily: FONT,
        fontSize: '34px',
        color: ink,
        fontStyle: 'bold',
      }),
    );
    if (day.feast)
      parts.push(
        this.add
          .text(w - 12, 8, t('select.boss'), {
            fontFamily: FONT,
            fontSize: '20px',
            color: ink,
            fontStyle: 'bold',
          })
          .setOrigin(1, 0),
      );
    if (!unlocked) parts.push(this.add.text(w - 12, h - 10, '🔒', { fontSize: '28px' }).setOrigin(1, 1));
    if (record && record.stars > 0) {
      parts.push(
        this.add
          .text(12, h - 8, starsText(record.stars), { fontFamily: FONT, fontSize: '28px', color: ink })
          .setOrigin(0, 1),
      );
    }
    const c = this.add.container(x + 5, y + 5, parts).setSize(w, h);
    c.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, w, h),
      (shape: Phaser.Geom.Rectangle, px: number, py: number) => Phaser.Geom.Rectangle.Contains(shape, px, py),
    );
    c.on('pointerover', () => {
      const tr = i18n();
      const best = record ? `   ·   ${t('select.best', { score: tr.number(record.bestScore) })}` : '';
      const locked = unlocked ? '' : `\n${t('select.locked')}`;
      this.info.setText(`${tr.date(day.month, day.day)} — ${tr.dayTitle(day)}${best}${locked}`);
    });
    if (unlocked) {
      c.input!.cursor = 'pointer';
      c.on('pointerup', () => this.scene.start('Game', { mode: 'campaign', dayIndex: day.index }));
    }
    return c;
  }
}
