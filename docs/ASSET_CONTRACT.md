# Asset contract

This is the agreement between the game code and the art in `public/assets/`. The code reads these files; it never writes them.

**Rule zero: art never crashes the game.** A missing file, a bad JSON entry or an unknown id is logged as a warning and replaced by a procedurally drawn placeholder. The game is fully playable with no art at all.

## Paths

All paths are relative to `public/assets/`. A leading `/` in a JSON path is accepted and stripped.

| File                           | Content                                                      |
| ------------------------------ | ------------------------------------------------------------ |
| `characters/characters.json`   | Character entries (see below)                                |
| `characters/{id}/{state}.png`  | Character images (referenced from JSON)                      |
| `blocks/blocks.json`           | Block entries (see below)                                    |
| `backgrounds/world-{1..5}.png` | One background per season (plus optional `-b`/`-c` variants) |
| `backgrounds/results-*.png`    | Results screen, win and lose (optional)                      |
| `ui/slingshot-back.png`        | Slingshot part drawn behind the pig                          |
| `ui/slingshot-front.png`       | Slingshot part drawn in front of the pig                     |
| `audio/{id}.mp3\|ogg\|wav`     | Optional sound/music override (below)                        |

## characters.json

An object keyed by character id. Each entry is validated on its own, so one bad entry does not discard the others.

```json
{
  "robed-man": {
    "width": 256,
    "height": 384,
    "anchor": { "x": 0.5, "y": 1 },
    "physics": { "shape": "capsule", "width": 36, "height": 80 },
    "states": {
      "idle": "characters/robed-man/idle.png",
      "damaged": "characters/robed-man/damaged.png",
      "defeated": "characters/robed-man/defeated.png"
    }
  }
}
```

### Units

- `width` / `height` are **texture pixels**. They only describe the image's resolution.
- `physics` is in **game pixels** and is used as-is for the hitbox: `{ "shape": "circle", "radius" }` or `{ "shape": "capsule", "width", "height" }`.
- The art is scaled **uniformly** to the character's logical game size (table below): by width for circles, by height for capsules. Ids not in the table assume the hitbox covers about 85% of the texture height.
- `anchor` (0..1, default 0.5/0.5) is pinned to the same point on the hitbox bounding box. `{ "x": 0.5, "y": 1 }` puts the art's bottom edge on the hitbox's bottom edge, so a standing figure's feet touch the ground. Pigs use the centre; robed figures and the cherub use the feet.

### Logical sizes (game pixels)

| Id                | Size (w × h) | Default hitbox   |
| ----------------- | ------------ | ---------------- |
| `pig-male`        | 48 × 48      | circle r 22      |
| `pig-female`      | 48 × 48      | circle r 22      |
| `hog`             | 54 × 54      | circle r 25      |
| `boar`            | 66 × 66      | circle r 30      |
| `robed-man`       | 44 × 84      | capsule 36 × 80  |
| `robed-woman`     | 42 × 80      | capsule 34 × 76  |
| `cherub`          | 44 × 44      | circle r 20      |
| `boss-angel`      | 90 × 120     | capsule 60 × 110 |
| `boss-joseph`     | 70 × 130     | capsule 50 × 120 |
| `boss-mary`       | 70 × 130     | capsule 50 × 120 |
| `boss-jesus`      | 70 × 130     | capsule 50 × 120 |
| `boss-god`        | 160 × 180    | circle r 80      |
| `ox`              | 84 × 72      | capsule 70 × 66  |
| `donkey`          | 70 × 72      | capsule 56 × 66  |
| `magi-melchior`   | 48 × 92      | capsule 38 × 86  |
| `magi-caspar`     | 48 × 92      | capsule 38 × 86  |
| `magi-balthazar`  | 48 × 92      | capsule 38 × 86  |
| `saint-peter`     | 50 × 88      | capsule 42 × 84  |
| `saint-paul`      | 44 × 86      | capsule 36 × 82  |
| `saint-john`      | 42 × 82      | capsule 34 × 78  |
| `saint-andrew`    | 44 × 84      | capsule 36 × 80  |
| `saint-thomas`    | 44 × 84      | capsule 36 × 80  |
| `judas`           | 40 × 80      | capsule 32 × 76  |
| `angel-harp`      | 56 × 80      | capsule 36 × 74  |
| `angel-trumpet`   | 56 × 80      | capsule 36 × 74  |
| `pope`            | 52 × 100     | capsule 42 × 94  |
| `cardinal`        | 48 × 90      | capsule 40 × 86  |
| `bishop`          | 46 × 96      | capsule 38 × 90  |
| `priest`          | 44 × 84      | capsule 36 × 80  |
| `friar`           | 46 × 82      | capsule 38 × 78  |
| `monk`            | 46 × 82      | capsule 38 × 78  |
| `nun`             | 42 × 80      | capsule 34 × 76  |
| `altar-boy`       | 36 × 64      | capsule 30 × 60  |
| `saint-lucy`      | 42 × 82      | capsule 34 × 78  |
| `saint-rita`      | 42 × 82      | capsule 34 × 78  |
| `saint-sebastian` | 44 × 86      | capsule 36 × 82  |

The second cast (from `ox` down) appears in generated levels by season. Until an id has art in `characters.json`, the enemy is drawn **and sized** as its stand-in (`robed-man`, `robed-woman` or `cherub`, set by `standIn` in `src/core/data/enemies.ts`), so missing art never breaks a level. All of them stand on their feet: use `anchor { "x": 0.5, "y": 1 }`. Prompts are in [ART_REQUEST.md](ART_REQUEST.md).

Optional boss ids the campaign already refers to (no art required yet): `boss-magi`, `boss-holy-spirit`, `boss-all-saints`, `boss-jesus-child`.

### States

- Every character: `idle`, `damaged` (shown at half HP or below), `defeated`.
- `boss-god` also: `phase2-idle`, `phase3-idle`.

Fallback: requested state → `idle` → placeholder.

## blocks.json

Either a bare array or `{ "blocks": [...] }`. Entries override the built-in catalog by id or add new ids.

```json
[
  {
    "id": "wood-plank-long",
    "material": "wood",
    "shape": "rect",
    "widthPx": 220,
    "heightPx": 24,
    "states": {
      "intact": "blocks/wood-plank-long/intact.png",
      "damaged": "blocks/wood-plank-long/damaged.png",
      "broken": "blocks/wood-plank-long/broken.png"
    }
  }
]
```

- `shape`: `rect`, `circle` or `triangle`. `widthPx` / `heightPx` are game pixels; the image is stretched to fit.
- `material` must be `wood`, `stone`, `glass` or `metal`. Other materials are rejected with a warning.
- States: `intact`, `damaged` (half HP or below), `broken`. Fallback: requested state → `intact` → placeholder.

### Canonical block ids

`{material}-{shape}` for every material:

| Suffix        | Shape    | Size (w × h) |
| ------------- | -------- | ------------ |
| `plank-long`  | rect     | 220 × 24     |
| `plank-short` | rect     | 110 × 24     |
| `pillar`      | rect     | 24 × 110     |
| `pillar-tall` | rect     | 24 × 220     |
| `block`       | rect     | 70 × 70      |
| `wide`        | rect     | 140 × 70     |
| `triangle`    | triangle | 70 × 70      |
| `ball`        | circle   | 70 × 70      |

## Backgrounds

| File          | Season |
| ------------- | ------ |
| `world-1.png` | Winter |
| `world-2.png` | Spring |
| `world-3.png` | Summer |
| `world-4.png` | Autumn |
| `world-5.png` | Advent |

| File               | Screen                                                  |
| ------------------ | ------------------------------------------------------- |
| `results-win.png`  | Level won: heaven, angelic trumpets (16:9, 1920 × 1080) |
| `results-lose.png` | Level lost: Golgotha with three empty crosses (16:9)    |

The results screens draw a translucent panel and three buttons in the centre, so keep the middle of those images calm. Over a painted results background the game only adds sparkles (win) or lightning flashes (lose); without it, the whole scene is drawn procedurally.

Each season can have up to two more backgrounds, `world-{n}-b.png` and `world-{n}-c.png` (same size and treatment). A level picks one of the season's files that exist, from its level id, so a day always shows the same place; missing variants are skipped. Prompts: [ART_REQUEST_SCENERY.md](ART_REQUEST_SCENERY.md). In the game the painting is drawn in screen space and covers the screen like in the menus, with a slight parallax; the level occupies the bottom third and the HUD the top corners.

Generated Endless levels (world 0) use a procedural backdrop. A missing background falls back to the procedural one for that season.

## Audio (optional)

Every sound is synthesised in code (`src/game/audio.ts`), so no audio file is required. A file at `audio/{id}.mp3` (or `.ogg`, `.wav`) replaces the synthesised version of that id. Missing or undecodable files are ignored.

| Id           | When                                         | Suggested length |
| ------------ | -------------------------------------------- | ---------------- |
| `music-menu` | Menu and calendar, loops                     | 30–90 s loop     |
| `music-game` | During a level, loops                        | 30–90 s loop     |
| `stretch`    | Pulling the slingshot (repeats as it grows)  | < 0.2 s          |
| `launch`     | Slingshot release                            | < 0.5 s          |
| `grunt`      | Pig launched / first impact (pitch varied)   | < 0.5 s          |
| `hit`        | A block takes damage                         | < 0.2 s          |
| `break`      | A block is destroyed                         | < 0.5 s          |
| `enemy`      | An enemy is defeated                         | < 1 s            |
| `boom`       | Explosion ability                            | < 1.5 s          |
| `alleluia`   | Choir "alleluia" (part of the win sound)     | 2–4 s            |
| `win`        | Level won (trumpets; replaces fanfare+choir) | 3–6 s            |
| `lose`       | Level lost                                   | 2–4 s            |

## Texture keys (for code)

`char:{id}:{state}`, `block:{id}:{state}`, `bg:world-{n}`, `bg:world-{n}-{b|c}`, `bg:results-win`, `bg:results-lose`, `ui:slingshot-back`, `ui:slingshot-front`. Placeholders use the same key prefixed with `ph:`.
