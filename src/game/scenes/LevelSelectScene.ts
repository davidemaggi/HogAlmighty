import Phaser from 'phaser';
import { audio } from '../audio';
import { worldOfMonth, type CampaignDay } from '../../core/campaign';
import { driftingClouds, mascot, panel, sceneBackdrop } from '../decor';
import { i18n, t } from '../i18n';
import { services } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';
import { button, starsText, title } from '../ui';
import { characterTexture } from '../views';

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const CELL_W = 210;
const CELL_H = 106;
const GRID_X = (WIDTH - CELL_W * 7) / 2;
const GRID_Y = 250;

/** The campaign calendar: one month per page, every day is playable. */
export class LevelSelectScene extends Phaser.Scene {
  private month = 1;
  private page!: Phaser.GameObjects.Container;
  private info!: Phaser.GameObjects.Text;
  private backdrop: Phaser.GameObjects.GameObject[] = [];
  private firstWeekday = 0;

  constructor() {
    super('LevelSelect');
  }

  init(data: { month?: number }): void {
    // Every day is open; the calendar starts on the current month.
    this.month = data.month ?? new Date().getMonth() + 1;
  }

  create(): void {
    audio().music('menu');
    this.cameras.main.setBackgroundColor(css(COLORS.panel));
    driftingClouds(this, 4, 200);
    // Grid panel, plus a pig and a cherub cheering beside the month name.
    panel(this, WIDTH / 2 - 580, HEIGHT - 165, 1160, 90, 0.55);
    mascot(this, 'pig-male', WIDTH / 2 - 420, 205, { height: 120, bob: 16, swing: 8 });
    mascot(this, 'cherub', WIDTH / 2 + 420, 200, { height: 110, bob: 20, swing: -6, delay: 200 });
    this.page = this.add.container(0, 0);
    this.info = this.add
      .text(WIDTH / 2, HEIGHT - 120, '', {
        fontFamily: FONT,
        fontSize: '32px',
        color: css(COLORS.cream),
        align: 'center',
        wordWrap: { width: 1080 },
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
    for (const o of this.backdrop) o.destroy();
    this.backdrop = sceneBackdrop(this, worldOfMonth(this.month), 0.15);
    const s = services();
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
            fontStyle: 'bold',
            stroke: css(COLORS.ink),
            strokeThickness: 6,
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
          .setAlpha(0.85),
      ),
    );

    // Weekday layout follows the current year; 29 Feb is always a campaign day.
    const firstWeekday = (new Date(s.year, this.month - 1, 1).getDay() + 6) % 7;
    this.firstWeekday = firstWeekday;
    const days = s.campaign.filter((d) => d.month === this.month);
    const rows = Math.ceil((firstWeekday + days.length) / 7);
    this.page.addAt(panel(this, GRID_X - 20, GRID_Y - 56, CELL_W * 7 + 40, CELL_H * rows + 70, 0.55), 0);
    days.forEach((day, i) => {
      const slot = firstWeekday + i;
      const x = GRID_X + (slot % 7) * CELL_W;
      const y = GRID_Y + Math.floor(slot / 7) * CELL_H;
      this.page.add(this.cell(day, x, y));
    });
    this.info.setText(t('select.pick'));
  }

  private cell(day: CampaignDay, x: number, y: number): Phaser.GameObjects.Container {
    const s = services();
    const record = s.progress.record(day.levelId);
    const cleared = s.progress.clearedDayKeys().has(day.key);
    const today = new Date();
    const isToday = today.getMonth() + 1 === day.month && today.getDate() === day.day;
    const w = CELL_W - 10;
    const h = CELL_H - 10;
    const sunday = (this.firstWeekday + day.day - 1) % 7 === 6;
    const fill = day.feast ? COLORS.gold : cleared ? 0x9fd889 : sunday ? 0xffe3ea : COLORS.cream;

    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 0.5).fillRoundedRect(4, 6, w, h, 16);
    g.fillStyle(fill, 1).fillRoundedRect(0, 0, w, h, 16);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(6, 4, w - 12, h * 0.3, 10);
    g.lineStyle(isToday ? 6 : 3, isToday ? COLORS.pink : COLORS.ink, 1).strokeRoundedRect(0, 0, w, h, 16);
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
    const tr = i18n();
    const label = day.feast ? tr.feastShortName(day.feast.id) : tr.saint(day.month, day.day).split(',')[0]!;
    parts.push(
      this.add
        .text(12, 46, label, {
          fontFamily: FONT,
          fontSize: '17px',
          color: ink,
          wordWrap: { width: day.feast ? w - 84 : cleared ? w - 56 : w - 20 },
          maxLines: 2,
          lineSpacing: -2,
        })
        .setAlpha(0.8),
    );
    if (day.feast) {
      parts.push(this.portrait(day.feast.bossId, w - 40, h - 4, 86));
      parts.push(
        this.add
          .text(w / 2 - 6, 10, t('select.boss'), {
            fontFamily: FONT,
            fontSize: '18px',
            color: css(COLORS.cream),
            backgroundColor: css(COLORS.sienna),
            padding: { x: 6, y: 2 },
            fontStyle: 'bold',
          })
          .setOrigin(0.5, 0),
      );
    } else if (cleared) {
      parts.push(this.portrait('pig-male', w - 30, h - 6, 46));
    }
    if (isToday) {
      parts.push(
        this.add
          .text(w / 2, -14, t('select.today'), {
            fontFamily: FONT,
            fontSize: '20px',
            color: css(COLORS.cream),
            backgroundColor: css(COLORS.pink),
            padding: { x: 10, y: 3 },
            fontStyle: 'bold',
            stroke: css(COLORS.ink),
            strokeThickness: 3,
          })
          .setOrigin(0.5, 0),
      );
    }
    if (record && record.stars > 0) {
      parts.push(
        this.add
          .text(w - 12, 10, starsText(record.stars), { fontFamily: FONT, fontSize: '20px', color: ink })
          .setOrigin(1, 0),
      );
    }
    const c = this.add.container(x + 5, y + 5, parts).setSize(w, h);
    if (isToday) {
      this.tweens.add({ targets: c, y: y + 1, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.inOut' });
    }
    c.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, w, h),
      (shape: Phaser.Geom.Rectangle, px: number, py: number) => Phaser.Geom.Rectangle.Contains(shape, px, py),
    );
    c.on('pointerover', () => {
      const best = record ? `   ·   ${t('select.best', { score: tr.number(record.bestScore) })}` : '';
      this.info.setText(`${tr.date(day.month, day.day)} — ${tr.dayTitle(day)}${best}`);
      g.setAlpha(0.85);
    });
    c.on('pointerout', () => g.setAlpha(1));
    c.input!.cursor = 'pointer';
    c.on('pointerup', () => this.scene.start('Game', { mode: 'campaign', dayIndex: day.index }));
    return c;
  }

  /** Small character portrait standing on (x, y), sized by height. */
  private portrait(id: string, x: number, y: number, height: number): Phaser.GameObjects.Image {
    const img = this.add.image(x, y, characterTexture(this, id, 'idle')).setOrigin(0.5, 1);
    img.setScale(height / img.height);
    return img;
  }
}
