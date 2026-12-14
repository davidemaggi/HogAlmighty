# Art request: more settings for each season

For the art agent (Codex). The code is already done: each season can show up to three backgrounds. A day always gets the same one, chosen from its level id. A missing file is skipped and the game uses one of the others, so the files can arrive one at a time.

## What to produce

Ten backgrounds, two more for each season. They join the existing `world-{n}.png`.

| File            | Season                 | Setting                          |
| --------------- | ---------------------- | -------------------------------- |
| `world-1-b.png` | Winter (Penitence)     | Snowy monastery cloister         |
| `world-1-c.png` | Winter (Penitence)     | Desert road of the Magi at dawn  |
| `world-2-b.png` | Spring (Lent)          | Jerusalem walls on Palm Sunday   |
| `world-2-c.png` | Spring (Lent)          | Garden of olive trees at night   |
| `world-3-b.png` | Summer (Ordinary Time) | Vineyard of Cana at sunset       |
| `world-3-c.png` | Summer (Ordinary Time) | Cliffside monastery over the sea |
| `world-4-b.png` | Autumn (All Souls)     | Roman catacombs                  |
| `world-4-c.png` | Autumn (All Souls)     | Abbey orchard at harvest         |
| `world-5-b.png` | Advent                 | Bethlehem under the star         |
| `world-5-c.png` | Advent                 | Snowy hill village at Christmas  |

Output: `public/assets/backgrounds/world-{n}-{b|c}.png`, **1920 × 1080, no alpha**, processed exactly like `world-{n}.png` (same reference image, same resize and compression).

## Pipeline

- Add the ten keys below to `assets/prompts/scenery.json`.
- `generate.mjs`: keys matching `world-{n}-{letter}` go to `public/assets/backgrounds/{key}.png` and are processed like `world-{n}`.
- Use `assets/style/style-reference.png` as the style reference, as for the existing seasons.
- Add a line per file to `public/assets/CREDITS.md`.

## How the game uses them

The painting fills the screen like in the menus ("cover" at 16:9) and moves slightly while the camera follows a pig. The level sits in the **bottom third**. The HUD sits in the **top corners**: title on the left, score and buttons on the right. Keep the bottom third and the middle quiet. Put the landmark in the upper middle or upper right, behind the buttons is fine.

## Prompts to merge into `assets/prompts/scenery.json`

```json
{
  "world-1-b": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Quiet monastery cloister in winter: a long row of round stone arches dusted with fresh snow, a simple bell tower with a bronze bell, a frozen stone fountain, bare trees, soft falling snowflakes, pale blue and lilac winter sky with a low pink sun. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-1-c": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Desert road of the three wise men at dawn: soft rolling golden dunes, a small palm oasis with a still pool, distant sandstone ruins, a peach and turquoise sky with one large bright guiding star with gentle long rays above the horizon. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-2-b": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Ancient Jerusalem seen from outside on a spring morning: tall cream limestone city walls with a great arched gate and square towers, scattered palm fronds on the dusty road, blossoming almond trees in pale pink, cypress trees, soft blue sky with light clouds. No domes. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-2-c": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Garden of ancient gnarled olive trees at night on a gentle hillside, low dry stone walls, a few flat rocks, distant city walls with tiny warm lit windows, deep teal and indigo sky with a big pale full moon and soft stars. Calm and slightly mysterious, not scary. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-3-b": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Vineyard of Cana at a summer sunset: rolling hills striped with grape vines, a wooden wedding pergola strung with warm paper lanterns, tall clay wine jars lined up beside it, a small white farmhouse, apricot and rose sky. Festive and warm. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-3-c": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Mediterranean monastery perched on a steep cliff above a sparkling sea at bright noon: whitewashed walls, terracotta roofs, a small bell tower, terraces of lemon trees, bougainvillea, a few seagulls far away as tiny strokes, clear cerulean sky. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-4-b": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Inside the Roman catacombs: long low tuff stone galleries with round vaulted ceilings, rows of empty sealed wall niches, faded simple floral frescoes, small clay oil lamps glowing warm amber in alcoves, a shaft of daylight falling from an opening at the top right. Cosy and mysterious, not scary, no skulls or bones. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-4-c": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Old stone abbey among autumn orchards at golden hour: apple and chestnut trees in orange and russet, falling leaves, wooden crates of apples, a stack of pumpkins, a small round stone well, the abbey church with a rose window on a low hill, warm hazy amber sky. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-5-b": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Bethlehem on a clear winter night: a small humble wooden stable with a thatched roof and a warm glow inside on a rocky hill, a sleepy little stone town with lit windows in the distance, one enormous bright star with long soft rays shining over the stable, deep blue sky full of tiny stars. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze.",
  "world-5-c": "Paint a full bleed panoramic landscape 16:9 horizontal side view gameplay background. Italian hill village in the snow at Christmas dusk: stone houses with warm lit windows and wreaths on the doors, strings of warm lights across a narrow piazza, a church with a tall bell tower, snow covered rooftops and pine trees, gentle snowfall, lavender and peach evening sky. Cosy and festive. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders, interface, symbols or blocks. Layered parallax-friendly silhouettes, muted pastel colors, low contrast atmospheric depth, broad flat cel shading, delicate colored outlines, no black. Keep middle and bottom gameplay space quiet and uncluttered. Main landmark in upper right third, uninterrupted scenery to both sides, soft distance haze."
}
```

## Checks

- Each file is 1920 × 1080, opaque, under about 1.5 MB.
- `corepack pnpm dev`, then open a few days of the same season: different days show different places, and the same day always shows the same one.
