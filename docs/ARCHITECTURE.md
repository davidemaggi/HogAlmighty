# Architecture

Hog Almighty is split into a **headless core** (pure TypeScript, runs in Node and Vitest) and a **Phaser view** that only reads simulation state. The same core could later be wrapped by a PWA shell or by Tauri without changes.

```mermaid
flowchart TD
  subgraph core["src/core (headless, no Phaser)"]
    util["util<br/>Rng · logger · emitter · vec"]
    data["data<br/>zod schemas · materials · blocks · pigs · enemies · registry"]
    physics["physics<br/>Box2D v3 adapter (px ↔ m)"]
    sim["sim<br/>Simulation · behaviors · scoring · trajectory"]
    gen["gen<br/>generator · validator"]
    campaign["campaign<br/>calendar · saints · feasts · Easter"]
    persistence["persistence<br/>StorageBackend · ProgressStore · SettingsStore"]
    i18n["i18n<br/>it / en messages · saints · translator"]
  end

  subgraph assets["src/assets (headless)"]
    manifest["manifest<br/>parse art JSON → load list, registry overrides, texture chains"]
  end

  subgraph game["src/game (Phaser 4)"]
    scenes["Boot → Preload → MainMenu → LevelSelect → Game (+ Hud) → Results"]
    views["views · placeholders · ui · theme"]
  end

  levels["src/levels<br/>hand-made JSON"]
  art[("public/assets<br/>(owned by the art agent)")]

  util --> data --> sim
  physics --> sim
  sim --> gen
  data --> gen
  gen --> campaign
  levels --> campaign
  art -. fetch .-> manifest
  manifest --> data
  manifest --> views
  campaign --> scenes
  persistence --> scenes
  i18n --> scenes
  sim -- "state + events" --> views
  scenes -- "launch / activateAbility" --> sim
```

## Layers

| Path                     | Responsibility                                                                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/util`          | Seeded `Rng` (the only gameplay randomness), `createLogger`, a typed event emitter, vector maths.                                                                                                                                                                                       |
| `src/core/data`          | zod schemas for materials, blocks, characters, pig and enemy types, and the level format. `ContentRegistry` merges built-in data with art overrides.                                                                                                                                    |
| `src/core/physics`       | Thin adapter over `box2d3-wasm`. Game code works in pixels (y down); the adapter converts to metres at 50 px/m.                                                                                                                                                                         |
| `src/core/sim`           | `Simulation`: builds a level, steps physics, turns contact impulses into damage, runs pig behaviors, keeps score, emits events.                                                                                                                                                         |
| `src/core/sim/behaviors` | Pig abilities registered by id (`dash`, `explode`). Data references them by id with params.                                                                                                                                                                                             |
| `src/core/gen`           | Procedural generator (towers, chapels, crowds, columns, pyramids, filled from the season's cast; shield blocks, small stacks in the gaps, and hills made of static `terrain` boxes) plus a validator (stability under no input, reachability of every enemy by a predicted trajectory). |
| `src/core/campaign`      | The calendar campaign: 366 days, saints, feasts (movable ones via the Easter computus), seasons, unlock rules (kept for Endless Purgatory and future modes; the calendar itself is fully open), the "today" blessing.                                                                   |
| `src/core/persistence`   | `StorageBackend` interface (localStorage, memory) and a versioned, zod-validated `ProgressStore`.                                                                                                                                                                                       |
| `src/core/i18n`          | Locales (`it` default, `en`), message dictionaries, Italian saint names, a translator for dates, numbers, feasts and seasons.                                                                                                                                                           |
| `src/assets`             | Parses `characters.json` / `blocks.json` per entry, builds the image load list, registry overrides and texture fallback chains. Never throws.                                                                                                                                           |
| `src/game`               | Phaser scenes, entity views, procedural placeholders, UI widgets. Reads state, never touches physics.                                                                                                                                                                                   |
| `src/levels`             | Hand-made level JSON (same schema as generated levels).                                                                                                                                                                                                                                 |

## Simulation loop and determinism

- Fixed step: `dt = 1/60 s`, 4 Box2D sub-steps. `GameScene` keeps an accumulator and runs at most 6 steps per rendered frame.
- Every random choice in gameplay or generation comes from `Rng` seeded by the level. `Math.random` is banned by ESLint. `freshSeed()` (crypto) is only used to pick a new Endless seed.
- The same seed and the same inputs produce the same level and the same outcome. `gen.test.ts` asserts this for the generator.
- Blocks break after a number of blows (`material.hits`). `blowsFromImpulse` in `scoring.ts` turns an impact impulse into 0 or more blows (`threshold`, `heavyImpulse`), with a per-block `blowCooldown`. Enemies take HP damage: `max(0, impulse × attackerMultiplier − threshold) × fragility`.

## Levels

Hand-made and generated levels share `LevelSchema` (`version: 1`): bounds, `groundY`, slingshot position, pig queue, blocks, enemies, optional terrain and water. Positions are shape centres in pixels.

Campaign days resolve through `resolveDayLevel`: a hand-made JSON if one exists for that day, otherwise `generateValidLevel` with a seed derived from the level id (`hashString('hog-almighty:' + levelId)`) and a difficulty taken from the day's position in the year.

## Boot and assets

1. `BootScene` loads the Box2D wasm (located with `new URL(..., import.meta.url)` so Vite bundles it).
2. `PreloadScene` fetches the art JSON with `fetch` + try/catch (the dev server may answer with HTML), builds the manifest, queues images with `maxRetries = 0`, then builds the registry, progress store and campaign into `services()`.
3. Every texture lookup walks a chain: requested state → base state (`idle` / `intact`) → procedural placeholder (`ph:` keys). Missing or broken art is logged and never fatal.

## Audio, PWA and deploy

- `src/game/audio.ts` synthesises music and effects with Web Audio. The context starts on the first user gesture and is suspended while the page is hidden. Files in `assets/audio/` override sounds when present.
- `public/manifest.webmanifest`, `public/icons/` and `public/sw.js` make the game installable. The service worker (registered only in production builds by `src/game/platform.ts`) is network-first for the page and cache-first for everything else, so the game plays offline after one visit. Bump `CACHE` in `sw.js` to drop old caches.
- `vite.config.ts` uses `base: './'`, so the build works from any sub-path. `.github/workflows/pages.yml` tests, builds and deploys `dist/` to GitHub Pages on every push to `main` (enable it once under Settings → Pages → Source: GitHub Actions).

## Testing

Vitest runs headless in Node. Key suites:

- `levels-winnable.test.ts`: a naive bot beats every hand-made level.
- `gen.test.ts`: generator determinism and validator behaviour.
- `campaign.test.ts`: Easter dates, feast placement for every year 1900–2300, unlock rules.
- `manifest.test.ts`: art parsing against fixtures in `src/assets/__fixtures__`.
