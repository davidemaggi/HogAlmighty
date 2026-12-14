# Game design

**Hog Almighty: Swine Intervention** is a physics slingshot game. You fling pigs at structures defended by humans dressed as religious figures. The tone is satire, aimed at costumes and pageantry, not at believers.

## Core loop

1. Drag back from the slingshot to aim; a dotted line previews the trajectory.
2. Release to launch. While the pig flies, tap (or press Space) to trigger its ability.
3. Defeat every enemy before you run out of pigs.

Controls: drag to aim, tap/Space for the ability, `R` to restart, `Esc` to leave.

## Pigs

| Type | Ability                                                                        |
| ---- | ------------------------------------------------------------------------------ |
| Pig  | None. Male and female variants are cosmetic, picked deterministically.         |
| Hog  | Tap to dash forward (×1.9 speed).                                              |
| Boar | Heavy (deals ×1.4 damage). Tap to explode, or it detonates 1.2 s after impact. |

## Enemies

| Type        | HP  | Score | Notes                                   |
| ----------- | --- | ----- | --------------------------------------- |
| Robed man   | 12  | 5000  |                                         |
| Robed woman | 11  | 5000  |                                         |
| Cherub      | 6   | 3000  | Fragile. Flying is not implemented yet. |

## Materials

| Material | HP  | Impact threshold | Fragility | Score |
| -------- | --- | ---------------- | --------- | ----- |
| Glass    | 6   | 0.8              | 1.5       | 300   |
| Wood     | 18  | 1.5              | 1.0       | 500   |
| Stone    | 55  | 4                | 0.8       | 1000  |
| Metal    | 110 | 6                | 0.6       | 1500  |

Damage per contact = `max(0, impulse × attacker multiplier − threshold) × fragility`. Blocks and characters show their "damaged" art at half HP or below.

## Scoring and stars

Points come from destroyed blocks and defeated enemies, plus 10,000 per unused pig on a win. Each level has a `parScore`:

- 3 stars at or above par
- 2 stars at 60% of par or more
- 1 star for any win

## Campaign: the calendar

The campaign is a year. Each of the 366 days (29 February included) is a level named after its saint, e.g. "St. Macrina".

- **Hybrid content.** Some days are hand-made levels; every other day is generated from a fixed seed, so it is identical for every player. Difficulty ramps from easy in January to hard in December.
- **Unlocking.** Days unlock in order: you can play every cleared day plus the next one. Replaying an unlocked day is always allowed.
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

The saint list in `src/core/campaign/saints.ts` is a draft based on the Roman/Italian calendar and should be reviewed.

## Endless Purgatory

A procedural mode that unlocks after the whole campaign is cleared (or with `?dev=1`). Each run starts from a fresh seed; every cleared circle descends one level deeper and gets harder.

## Languages

Italian (default) and English. Flags in the main menu switch language; the choice is saved in the browser. Saints, feasts, seasons, dates and numbers are localised.

## Out of scope for now

Bosses, audio, PWA/offline, Tauri packaging, flying cherubs, mud trails.
