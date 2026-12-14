# Hog Almighty — agent guide

Browser-first physics slingshot game ("Swine Intervention"). TypeScript (strict), Vite, Phaser 4, Box2D v3 (`box2d3-wasm`), zod, Vitest.

## Commands

pnpm is pinned through `packageManager` and must be run via corepack. The global pnpm is too old.

```sh
corepack pnpm install
corepack pnpm dev          # http://localhost:5173  (add ?dev=1 to unlock every day + Endless Purgatory)
corepack pnpm test         # vitest, headless (Node)
corepack pnpm lint         # eslint + prettier --check
corepack pnpm typecheck
corepack pnpm build
corepack pnpm run ci       # all of the above, same as GitHub Actions
```

## Ownership: never write to the art folders

Another agent owns `assets/`, `public/assets/` and `tools/assets/`. **Never create, edit, delete or stage files there.** That includes formatting them or adding them to fixtures through git.

- Tests use copies in `src/**/__fixtures__/`. Refresh a fixture by copying it; never point a test at `public/assets`.
- The contract between code and art is [docs/ASSET_CONTRACT.md](docs/ASSET_CONTRACT.md). If the art doesn't match it, make the code tolerate it (warn and fall back) and update the doc. Don't touch the art.

## Git

- Small conventional commits (`feat(sim): …`, `fix(assets): …`).
- **Stage explicit paths only** (`git add -A src/core docs`). Never run `git add -A` or `git add .` at the root, because the art agent's uncommitted work lives in the same tree.
- Never run destructive commands (`git checkout -- .`, `git reset --hard`, `git clean`) on a shared tree.
- No AI attribution: no `Co-Authored-By: Claude`, no "Generated with" lines.

## Architecture rules (enforced by ESLint where possible)

- `src/core/**` and `src/assets/**` are **headless**: they must not import `phaser` or `src/game/**`. They run in Node and Vitest.
- **Determinism:** the simulation advances with a fixed `dt` (1/60 s, 4 sub-steps). All gameplay randomness comes from the seeded `Rng` (`src/core/util/rng.ts`). `Math.random` is banned by lint. For non-gameplay entropy (picking an Endless seed), use `freshSeed()` in `src/game/env.ts`.
- **Data first:** materials, blocks, pigs, enemies and levels are plain data validated with zod (`src/core/data/schemas.ts`). Abilities are behaviors registered by id (`src/core/sim/behaviors/`). Add a behavior, then reference it from data.
- **Assets never crash the game.** Every texture resolves through a fallback chain that ends in a procedurally drawn placeholder (`src/game/placeholders.ts`).
- The view (`src/game/**`) only reads simulation state and events. It never changes physics directly; it goes through `Simulation.launch` and `Simulation.activateAbility`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## Conventions

- Units are pixels with y pointing down (the physics adapter converts to metres at 50 px/m). Angles are in radians. Impulses are in N·s.
- Use `createLogger('scope')` instead of `console.*`.
- No hard-coded player-facing text: add a key to both `en` and `it` in `src/core/i18n/messages.ts` and use `t()` / `i18n()` from `src/game/i18n.ts`. Italian is the default locale.
- Tests sit next to the code (`*.test.ts`). Any change to the sim, levels or generator must keep these green:
  - `levels-winnable.test.ts`: a naive bot must beat every hand-made level.
  - `gen.test.ts`: determinism and validator behaviour.
- If you change level balance or materials, run the bot test and the generator validity-rate test.
