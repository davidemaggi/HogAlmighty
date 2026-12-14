import Phaser from 'phaser';
import { BackdropScene } from './game/scenes/BackdropScene';
import { BootScene } from './game/scenes/BootScene';
import { GameScene } from './game/scenes/GameScene';
import { HudScene } from './game/scenes/HudScene';
import { LevelSelectScene } from './game/scenes/LevelSelectScene';
import { MainMenuScene } from './game/scenes/MainMenuScene';
import { PreloadScene } from './game/scenes/PreloadScene';
import { ResultsScene } from './game/scenes/ResultsScene';
import { COLORS, HEIGHT, WIDTH, css } from './game/theme';
import { setLogLevel } from './core/util/logger';
import { defaultStorage, SettingsStore } from './core/persistence';
import { initI18n } from './game/i18n';
import { initAudio } from './game/audio';
import { setupPlatform } from './game/platform';

setLogLevel(import.meta.env.DEV ? 'debug' : 'info');
const settings = new SettingsStore(defaultStorage());
initI18n(settings);
initAudio(settings);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: css(COLORS.panel),
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WIDTH,
    height: HEIGHT,
  },
  loader: { maxRetries: 0 },
  input: { activePointers: 2 },
  scene: [
    BootScene,
    PreloadScene,
    MainMenuScene,
    LevelSelectScene,
    BackdropScene,
    GameScene,
    HudScene,
    ResultsScene,
  ],
});

setupPlatform(game);

if (import.meta.env.DEV) (globalThis as { __hog?: Phaser.Game }).__hog = game;
