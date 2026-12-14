import Phaser from 'phaser';
import { buildAssetManifest, BLOCKS_JSON, CHARACTERS_JSON, type AssetManifest } from '../../assets';
import { buildCampaign } from '../../core/campaign';
import { createContentRegistry } from '../../core/data/registry';
import { defaultStorage, ProgressStore } from '../../core/persistence';
import { createLogger } from '../../core/util/logger';
import { isDevUnlocked } from '../env';
import { t } from '../i18n';
import { setServices } from '../services';
import { COLORS, FONT, HEIGHT, WIDTH, css } from '../theme';

const log = createLogger('preload');

/** Fetch optional JSON; anything wrong (404, HTML fallback, bad JSON) → undefined. */
async function fetchJson(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return undefined;
    return JSON.parse(await res.text()) as unknown;
  } catch (err) {
    log.info(`${url} unavailable`, err);
    return undefined;
  }
}

/** Loads the asset JSON, then every image it references; missing art is fine. */
export class PreloadScene extends Phaser.Scene {
  private label!: Phaser.GameObjects.Text;

  constructor() {
    super('Preload');
  }

  create(): void {
    this.label = this.add
      .text(WIDTH / 2, HEIGHT / 2, t('preload.loading'), {
        fontFamily: FONT,
        fontSize: '40px',
        color: css(COLORS.cream),
      })
      .setOrigin(0.5);
    void this.run();
  }

  private async run(): Promise<void> {
    const [characters, blocks] = await Promise.all([fetchJson(CHARACTERS_JSON), fetchJson(BLOCKS_JSON)]);
    const manifest = buildAssetManifest({ characters, blocks });
    await this.loadImages(manifest);

    const year = new Date().getFullYear();
    setServices({
      registry: createContentRegistry(manifest.registryOverrides),
      manifest,
      progress: new ProgressStore(defaultStorage()),
      campaign: buildCampaign({ year }),
      year,
      devUnlocked: isDevUnlocked(),
    });
    this.scene.start('MainMenu');
  }

  private loadImages(manifest: AssetManifest): Promise<void> {
    if (manifest.images.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      let failed = 0;
      this.load.maxRetries = 0;
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
        failed++;
        log.debug(`missing art ${file.key}; placeholder will be used`);
      });
      this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) =>
        this.label.setText(t('preload.progress', { pct: Math.round(p * 100) })),
      );
      this.load.once(Phaser.Loader.Events.COMPLETE, () => {
        log.info(`art loaded: ${manifest.images.length - failed} files, ${failed} missing (placeholders)`);
        resolve();
      });
      for (const img of manifest.images) this.load.image(img.key, img.url);
      this.load.start();
    });
  }
}
