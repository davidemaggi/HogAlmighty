# Game design

**Hog Almighty: Swine Intervention** is a physics slingshot game. You fling pigs at structures defended by humans dressed as religious figures. The tone is satire, aimed at costumes and pageantry, not at believers.

## Core loop

1. Drag back from the slingshot to aim; a dotted line previews the trajectory.
2. Release to launch. While the pig flies, tap (or press Space) to trigger its ability.
3. The next pig is ready 0.8 s after a launch (`SimConfig.reloadTime`), even if the previous one is still moving. Launch too early at your own risk.
4. Defeat every enemy before you run out of pigs. The level ends 1.5 s after the last enemy falls (`winSettleTime`), without waiting for the rubble to settle.

The camera shows the whole action area while you aim, zooms in to follow a pig in flight, lingers briefly on the impact, then eases back.

Controls: drag to aim, tap/Space for the ability, `R` to restart, `Esc` to leave.

## Pigs

| Type | Ability                                                                        |
| ---- | ------------------------------------------------------------------------------ |
| Pig  | None. Male and female variants are cosmetic, picked deterministically.         |
| Hog  | Tap to dash forward (×1.9 speed).                                              |
| Boar | Heavy (deals ×1.4 damage). Tap to explode, or it detonates 1.2 s after impact. |

## Enemies

| Type        | HP  | Impact threshold | Score | Notes                                   |
| ----------- | --- | ---------------- | ----- | --------------------------------------- |
| Robed man   | 5   | 0.4              | 5000  |                                         |
| Robed woman | 4.5 | 0.4              | 5000  |                                         |
| Cherub      | 3   | 0.3              | 3000  | Fragile. Flying is not implemented yet. |

### The second cast

Each season adds its own characters to the shared robed faithful and cherubs. The tougher ones (the ox, the pope, Peter) take more hits and score more; Judas and the altar boy go down easily.

| World     | Season cast                                                               |
| --------- | ------------------------------------------------------------------------- |
| 1 Winter  | Angels (harp, trumpet), pope, cardinal, bishop, monk, Sebastian, the Magi |
| 2 Spring  | Peter, John, Andrew, Thomas, Judas, priest, donkey                        |
| 3 Summer  | Priest, friar, nun, monk, altar boy, bishop, Rita                         |
| 4 Autumn  | Peter, Andrew, Paul, Lucy, Rita, Sebastian, cardinal                      |
| 5 Advent  | Ox, donkey, the three Magi, angels, Lucy                                  |
| 0 Endless | Everyone                                                                  |

Until a character has art, it appears with the look and hitbox of its stand-in (robed man, robed woman or cherub). The prompts for the art are in [ART_REQUEST.md](ART_REQUEST.md).

Enemies are deliberately fragile: any direct pig hit kills, and so does a fall of about 120 px or more (or a block landing on them). A gentle 60 px drop onto their feet is survivable.

## Materials

Blocks break after a number of **blows**, not after an HP total, so the rule is easy to read while playing:

| Material | Blows | Impact threshold (N·s) | Extra blow every (N·s) | Score |
| -------- | ----- | ---------------------- | ---------------------- | ----- |
| Wood     | 1     | 3.0                    | 6                      | 500   |
| Glass    | 2     | 1.2                    | 2.5                    | 300   |
| Stone    | 5     | 3.5                    | 4                      | 1000  |
| Metal    | 8     | 5                      | 5                      | 1500  |

A contact counts as a blow when `impulse × attacker multiplier` reaches the material's threshold. A hard hit counts as several: `1 + floor((impulse − threshold) / extra)`. The same block takes at most one blow every 0.15 s, so a single crash that sends several contacts in a row is not counted many times. An explosion deals one blow per 25 damage (rounded up). Glass needs two blows but has the lowest threshold, so even a light knock or a falling plank cracks it. Nothing takes damage during the first second while structures settle.

Characters still use HP: damage per contact = `max(0, impulse × attacker multiplier − threshold) × fragility`. Blocks and characters show their "damaged" art at half their blows or HP or below.

## Scoring and stars

Points come from destroyed blocks and defeated enemies, plus 10,000 per unused pig on a win. Each level has a `parScore`:

- 3 stars at or above par
- 2 stars at 60% of par or more
- 1 star for any win

## Campaign: the calendar

The campaign is a year. Each of the 366 days (29 February included) is a level named after its saint, e.g. "St. Macrina".

- **Hybrid content.** Some days are hand-made levels; every other day is generated from a fixed seed, so it is identical for every player. Difficulty ramps from easy in January to hard in December.
- **Every day is open.** Any day can be played at any time; the calendar opens on the current month and highlights today. Cleared days turn green.
- **Today's blessing.** Playing the day that matches the real date shows a banner and doubles the score.

### Seasons (worlds)

| World | Season | Months  |
| ----- | ------ | ------- |
| 1     | Winter | Jan–Feb |
| 2     | Spring | Mar–May |
| 3     | Summer | Jun–Aug |
| 4     | Autumn | Sep–Nov |
| 5     | Advent | Dec     |

### Feast days

Feasts replace the saint of their day and are meant to host a boss.

| Feast          | Date                     | Boss id            |
| -------------- | ------------------------ | ------------------ |
| Epiphany       | 6 Jan                    | `boss-magi`        |
| St. Joseph     | 19 Mar                   | `boss-joseph`      |
| Annunciation   | 25 Mar                   | `boss-angel`       |
| Easter         | Easter Sunday (computus) | `boss-jesus`       |
| Pentecost      | Easter + 49 days         | `boss-holy-spirit` |
| Assumption     | 15 Aug                   | `boss-mary`        |
| All Saints     | 1 Nov                    | `boss-all-saints`  |
| Christmas      | 25 Dec                   | `boss-jesus-child` |
| Judgment Night | 31 Dec                   | `boss-god`         |

Movable feasts are placed first. If a fixed feast lands on the same day (Easter on 25 March, as in 2035), the fixed feast moves to the next free day.

**Not implemented yet:** boss fights. For now feast days are harder generated levels (+0.1 difficulty) flagged "BOSS" in the calendar.

Saint names come from the Vatican News "Santo del giorno" / "Saint of the day" pages (`vaticannews.va/it/santo-del-giorno/MM/DD.html` and `/en/saints/MM/DD.html`); the two languages can feature different saints on the same day.

## Endless Purgatory

A procedural mode that unlocks after the whole campaign is cleared (or with `?dev=1`). Each run starts from a fresh seed; every cleared circle descends one level deeper and gets harder.

## Languages

Italian (default) and English. Flags in the main menu switch language; the choice is saved in the browser. Saints, feasts, seasons, dates and numbers are localised.

## Audio

Synthesised with Web Audio, no files needed: a small sacred-dance loop (organ, lute, frame drum, tambourine) for the menu and for levels, rubber-band creak while aiming, twang and whoosh on launch, pig grunts, wood/stone/glass/metal breaks, a choir "ah" when an enemy falls, angelic trumpets plus a sung "alleluia" on victory and a sad trombone over a low organ on defeat. The speaker button (or `M`) mutes everything; the choice is saved. Real recordings can replace any sound, see [ASSET_CONTRACT.md](ASSET_CONTRACT.md#audio-optional).

## Results screen

Victory shows rays of light, two angelic trumpets with banners, cherubs and rising sparkles. Defeat shows Golgotha with three crosses under a stormy sky with lightning. Both are drawn in code; the painted backgrounds `results-win.png` / `results-lose.png` take their place when they exist.

## Mobile and install

The game is a PWA: it can be installed to the home screen and plays offline after the first visit. On phones it runs in landscape; in portrait an overlay asks to rotate the device, and the first tap goes fullscreen when the browser allows it. The canvas keeps a 16:9 frame and letterboxes on wider screens.

## Out of scope for now

Tauri packaging, flying cherubs, mud trails.
