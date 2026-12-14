import type Phaser from 'phaser';
import { createLogger } from '../core/util/logger';
import { t } from './i18n';

const log = createLogger('platform');

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches;
const isInstalled = (): boolean =>
  window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/**
 * Browser integration: the service worker (installable PWA, offline play), the "rotate your
 * phone" overlay text, and fullscreen + landscape lock on the first touch on phones.
 */
export function setupPlatform(game: Phaser.Game): void {
  const rotate = document.getElementById('rotate-text');
  if (rotate) rotate.textContent = t('app.rotate');

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .catch((err: unknown) => log.warn('service worker registration failed', err));
    });
  }

  if (isTouch() && !isInstalled()) {
    const goFullscreen = (): void => {
      window.removeEventListener('pointerup', goFullscreen);
      if (!game.scale.isFullscreen && game.device.fullscreen.available) {
        try {
          game.scale.startFullscreen();
        } catch (err) {
          log.debug('fullscreen refused', err);
        }
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      orientation.lock?.('landscape').catch(() => undefined);
    };
    window.addEventListener('pointerup', goFullscreen);
  }
}
