# Art request: second cast and results backgrounds

For the art agent (Codex) and for whoever runs the image generator. The code is already done and waits for these files: every new character is in the game today, drawn as a stand-in (`robed-man`, `robed-woman` or `cherub`) until its sprites exist. Missing files never break anything.

Same pipeline, same style as the first cast: one cast sheet first, then one sprite per state, cut out with `tools/assets/generate.mjs`.

## What to produce

| What                                                     | Output                                                                        | Count    |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- | -------- |
| Cast sheet 2: nativity and apostles                      | `assets/style/cast-2.png`                                                     | 1        |
| Cast sheet 3: clergy, angels and saints                  | `assets/style/cast-3.png`                                                     | 1        |
| Sprites, 24 characters × `idle` / `damaged` / `defeated` | `public/assets/characters/{id}/{state}.png` plus entries in `characters.json` | 72       |
| Results backgrounds                                      | `public/assets/backgrounds/results-win.png`, `results-lose.png`               | 2        |
| Optional audio                                           | `public/assets/audio/{id}.mp3` (see the end)                                  | up to 12 |

## Order

1. Generate `cast-2` and `cast-3` **with the existing `assets/style/style-reference.png` as Image 1**, so the new casts match the first one.
2. Generate each sprite with **its own cast sheet as Image 1** (`sheets` below says which). The sprite prompts say "Only the top row first …": the row and position refer to that sheet.
3. Results backgrounds: same as `world-N`, with `style-reference.png` as the style reference, resized to 1920 × 1080, no alpha.

## Changes the pipeline needs (tools/assets)

- `generate.mjs`: a sheet key other than `style-reference` (`cast-2`, `cast-3`) is generated like `style-reference` (no transparency, copied to `assets/style/{key}.png`) but **with** `assets/style/style-reference.png` as reference. A sprite of an id listed in `sheets` uses `assets/style/{sheet}.png` as reference instead of the style reference.
- `generate.mjs`: keys starting with `results-` go to `public/assets/backgrounds/` and are processed like `world-N`.
- `sprites.mjs`: add the 24 ids to `sizes` (table below). `ox` and `donkey` are animals on four legs: **landscape** canvas 384 × 256 instead of 256 × 384, still anchored at the feet (`anchor { x: 0.5, y: 1 }`) with a capsule hitbox.
- Everything else stays the same: anchor at the feet, capsule hitbox measured from alpha, states `idle` / `damaged` / `defeated`.

### Logical sizes (`sizes` in sprites.mjs, the same as `DEFAULT_CHARACTER_HINTS` in the code)

```js
  ox: [84, 72],
  donkey: [70, 72],
  "angel-harp": [56, 80],
  judas: [40, 80],
  "magi-melchior": [48, 92],
  "magi-caspar": [48, 92],
  "magi-balthazar": [48, 92],
  "saint-peter": [50, 88],
  "saint-paul": [44, 86],
  "saint-john": [42, 82],
  "saint-andrew": [44, 84],
  "saint-thomas": [44, 84],
  pope: [52, 100],
  cardinal: [48, 90],
  bishop: [46, 96],
  priest: [44, 84],
  friar: [46, 82],
  monk: [46, 82],
  nun: [42, 80],
  "altar-boy": [36, 64],
  "angel-trumpet": [56, 80],
  "saint-lucy": [42, 82],
  "saint-rita": [42, 82],
  "saint-sebastian": [44, 86],
```

The default hitboxes in code are in [ASSET_CONTRACT.md](ASSET_CONTRACT.md#logical-sizes-game-pixels). The measured ones in `characters.json` take precedence, as for the first cast.

## Prompts to merge into `assets/prompts/characters.json`

`template` stays the same as now (Image 1 + style + `{subject}`). These keys are added; the cast sheets are prompts on their own, without the template, like `style-reference`.

```json
{
  "cast-2": "Image 1 is the original cast reference: match its exact art style, ink weight, eye design, proportions, palette and cel shading, but draw a completely new cast. Make a cast reference sheet, wide landscape, exactly 4 columns by 3 rows of separate fully visible characters on a plain light cream background. Equal cells, generous clear gaps. Original 2D satirical cartoon game art. Chunky exaggerated proportions, thick flowing near-black aubergine ink contour, bold tapered inner lines, huge expressive ivory eyes with small ink pupils, flat saturated fills with a single crisp cel shadow on lower right. Coral and strawberry pink, burnt sienna, warm ivory, ochre gold and rich lapis blue. Irreverent, funny, instantly legible at thumbnail size. No gradients, texture, writing, borders or ground shadows.\nRow 1 left to right: (1) big sleepy brown and ivory nativity ox standing on all four hooves, side view facing left, stubby horns, straw hanging from its mouth, bored half-closed eyes (2) small grey nativity donkey on all four hooves, side view facing left, enormous upright ears, stubborn smug smirk, little saddle blanket (3) bored chubby grown-up angel in pale blue robe with fluffy wings and gold ring halo, strumming a small golden harp, rolling eyes (4) skinny shifty Judas in mustard yellow robe and dark beard, side-eye, clutching a fat jingling coin bag to his chest, sly grin.\nRow 2 left to right: (1) Melchior, very old wise king with long white beard, tall gold crown, ochre and red robe, proudly offering a small gold casket (2) Caspar, young beardless king with lapis turban and small crown, green and gold robe, swinging a smoking frankincense censer, smug (3) Balthazar, dignified tall African king with short black beard, purple and gold robe, jewelled crown, holding a jar of myrrh, regal and amused (4) Saint Peter, burly balding fisherman with white curly fringe and beard, blue and ochre robe, huge pair of golden keys over his shoulder, bit of fishing net on his belt.\nRow 3 left to right: (1) Saint Paul, bald dome with long dark pointed beard, red cloak over green tunic, short sword in one hand and rolled scroll in the other, lecturing finger (2) Saint John, beardless young apostle with curly auburn hair, green tunic and red mantle, hugging a big book and quill, dreamy smile (3) Saint Andrew, lanky grey-bearded fisherman in ochre and green, carrying a small X-shaped wooden cross and holding up a fish proudly (4) Saint Thomas, doubtful apostle in brown and blue robe, one eyebrow sky high, skeptical squint, pointing index finger raised as if to poke.\nThe two animals stand on all four legs facing left; everyone else stands facing slightly left, full length to sandals, with pompous smug expressions.",
  "cast-3": "Image 1 is the original cast reference: match its exact art style, ink weight, eye design, proportions, palette and cel shading, but draw a completely new cast. Make a cast reference sheet, wide landscape, exactly 4 columns by 3 rows of separate fully visible characters on a plain light cream background. Equal cells, generous clear gaps. Original 2D satirical cartoon game art. Chunky exaggerated proportions, thick flowing near-black aubergine ink contour, bold tapered inner lines, huge expressive ivory eyes with small ink pupils, flat saturated fills with a single crisp cel shadow on lower right. Coral and strawberry pink, burnt sienna, warm ivory, ochre gold and rich lapis blue. Irreverent, funny, instantly legible at thumbnail size. No gradients, texture, writing, borders or ground shadows.\nRow 1 left to right, the clergy, standing facing slightly left, full length, pompous smug expressions: (1) fictional elderly pope, not any real person, white cassock, red cape, very tall white and gold mitre, gold crosier staff, one hand raised in a lazy blessing (2) plump cardinal in scarlet cassock, scarlet skullcap and red sash, gold pectoral cross, nose in the air (3) bishop in magenta cassock with pointed gold-trimmed mitre and curled crosier, arms crossed, smug (4) nervous parish priest in black cassock with white collar, sweaty brow, holding a small black prayer book.\nRow 2 left to right: (1) round jolly friar in brown habit with rope belt, tonsured head, rosy cheeks, holding a wine flask behind his back (2) silent monk in black habit with hood up, hands hidden in sleeves, eyes half closed, finger to lips (3) stern nun in black and white habit, wooden ruler in hand, one eyebrow raised in disapproval (4) small mischievous altar boy in red cassock and white surplice, swinging a smoking censer, cheeky grin.\nRow 3 left to right: (1) angel in white robe with big wings and gold halo, cheeks comically puffed, blowing a long golden trumpet (2) Saint Lucy, serene young woman in white dress with red sash, crown of lit candles on her head, holding a small gold dish (3) Saint Rita, nun in black habit holding red roses, one tiny thorn on her forehead, patient long-suffering smile (4) Saint Sebastian, athletic young man in a white loincloth and red drape, several comic rubber-tipped toy arrows stuck to his drape, annoyed eye-roll, no blood.\nKeep it affectionate satire: comic, never hateful.",
  "ox/idle": "Only the top row first sleepy brown and ivory ox on four hooves with straw in its mouth. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Healthy and smug, match reference expression and pose exactly.",
  "ox/damaged": "Only the top row first sleepy brown and ivory ox on four hooves with straw in its mouth. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "ox/defeated": "Only the top row first sleepy brown and ivory ox on four hooves with straw in its mouth. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "donkey/idle": "Only the top row second grey donkey with huge ears and saddle blanket. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Healthy and smug, match reference expression and pose exactly.",
  "donkey/damaged": "Only the top row second grey donkey with huge ears and saddle blanket. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "donkey/defeated": "Only the top row second grey donkey with huge ears and saddle blanket. Landscape 3:2 canvas. Same orientation as reference. Compact pose with entire figure visible including all four hooves. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "angel-harp/idle": "Only the top row third bored angel with blue robe, wings, halo and golden harp. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "angel-harp/damaged": "Only the top row third bored angel with blue robe, wings, halo and golden harp. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "angel-harp/defeated": "Only the top row third bored angel with blue robe, wings, halo and golden harp. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "judas/idle": "Only the top row fourth shifty Judas in mustard robe clutching a coin bag. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "judas/damaged": "Only the top row fourth shifty Judas in mustard robe clutching a coin bag. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "judas/defeated": "Only the top row fourth shifty Judas in mustard robe clutching a coin bag. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "magi-melchior/idle": "Only the middle row first old white-bearded king with tall gold crown and gold casket. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "magi-melchior/damaged": "Only the middle row first old white-bearded king with tall gold crown and gold casket. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "magi-melchior/defeated": "Only the middle row first old white-bearded king with tall gold crown and gold casket. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "magi-caspar/idle": "Only the middle row second young king with turban, crown and frankincense censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "magi-caspar/damaged": "Only the middle row second young king with turban, crown and frankincense censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "magi-caspar/defeated": "Only the middle row second young king with turban, crown and frankincense censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "magi-balthazar/idle": "Only the middle row third dignified king in purple and gold robe holding a myrrh jar. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "magi-balthazar/damaged": "Only the middle row third dignified king in purple and gold robe holding a myrrh jar. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "magi-balthazar/defeated": "Only the middle row third dignified king in purple and gold robe holding a myrrh jar. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-peter/idle": "Only the middle row fourth burly balding Saint Peter with huge golden keys. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-peter/damaged": "Only the middle row fourth burly balding Saint Peter with huge golden keys. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-peter/defeated": "Only the middle row fourth burly balding Saint Peter with huge golden keys. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-paul/idle": "Only the bottom row first bald Saint Paul with long dark beard, sword and scroll. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-paul/damaged": "Only the bottom row first bald Saint Paul with long dark beard, sword and scroll. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-paul/defeated": "Only the bottom row first bald Saint Paul with long dark beard, sword and scroll. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-john/idle": "Only the bottom row second young beardless Saint John with book and quill. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-john/damaged": "Only the bottom row second young beardless Saint John with book and quill. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-john/defeated": "Only the bottom row second young beardless Saint John with book and quill. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-andrew/idle": "Only the bottom row third grey-bearded Saint Andrew with small X-shaped cross and fish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-andrew/damaged": "Only the bottom row third grey-bearded Saint Andrew with small X-shaped cross and fish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-andrew/defeated": "Only the bottom row third grey-bearded Saint Andrew with small X-shaped cross and fish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-thomas/idle": "Only the bottom row fourth skeptical Saint Thomas with raised pointing finger. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-thomas/damaged": "Only the bottom row fourth skeptical Saint Thomas with raised pointing finger. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-thomas/defeated": "Only the bottom row fourth skeptical Saint Thomas with raised pointing finger. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "pope/idle": "Only the top row first elderly pope with very tall white and gold mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "pope/damaged": "Only the top row first elderly pope with very tall white and gold mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "pope/defeated": "Only the top row first elderly pope with very tall white and gold mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "cardinal/idle": "Only the top row second plump cardinal all in scarlet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "cardinal/damaged": "Only the top row second plump cardinal all in scarlet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "cardinal/defeated": "Only the top row second plump cardinal all in scarlet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "bishop/idle": "Only the top row third bishop in magenta with pointed mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "bishop/damaged": "Only the top row third bishop in magenta with pointed mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "bishop/defeated": "Only the top row third bishop in magenta with pointed mitre and crosier. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "priest/idle": "Only the top row fourth nervous black-cassock priest with prayer book. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "priest/damaged": "Only the top row fourth nervous black-cassock priest with prayer book. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "priest/defeated": "Only the top row fourth nervous black-cassock priest with prayer book. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "friar/idle": "Only the middle row first round tonsured friar in brown habit. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "friar/damaged": "Only the middle row first round tonsured friar in brown habit. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "friar/defeated": "Only the middle row first round tonsured friar in brown habit. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "monk/idle": "Only the middle row second hooded black-habit monk. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "monk/damaged": "Only the middle row second hooded black-habit monk. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "monk/defeated": "Only the middle row second hooded black-habit monk. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "nun/idle": "Only the middle row third stern nun with wooden ruler. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "nun/damaged": "Only the middle row third stern nun with wooden ruler. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "nun/defeated": "Only the middle row third stern nun with wooden ruler. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "altar-boy/idle": "Only the middle row fourth small altar boy in red and white with censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "altar-boy/damaged": "Only the middle row fourth small altar boy in red and white with censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "altar-boy/defeated": "Only the middle row fourth small altar boy in red and white with censer. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "angel-trumpet/idle": "Only the bottom row first angel with puffed cheeks blowing a long golden trumpet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "angel-trumpet/damaged": "Only the bottom row first angel with puffed cheeks blowing a long golden trumpet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "angel-trumpet/defeated": "Only the bottom row first angel with puffed cheeks blowing a long golden trumpet. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-lucy/idle": "Only the bottom row second Saint Lucy with crown of candles and gold dish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-lucy/damaged": "Only the bottom row second Saint Lucy with crown of candles and gold dish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-lucy/defeated": "Only the bottom row second Saint Lucy with crown of candles and gold dish. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-rita/idle": "Only the bottom row third Saint Rita in black habit with red roses. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-rita/damaged": "Only the bottom row third Saint Rita in black habit with red roses. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-rita/defeated": "Only the bottom row third Saint Rita in black habit with red roses. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore.",
  "saint-sebastian/idle": "Only the bottom row fourth Saint Sebastian with comic toy arrows stuck to his drape. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Healthy and smug, match reference expression and pose exactly.",
  "saint-sebastian/damaged": "Only the bottom row fourth Saint Sebastian with comic toy arrows stuck to his drape. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Hurt, one eye squinting, grimacing, small plum cheek bruise and clearly visible crossed tan sticking plasters on forehead. Crack any existing halo. No gore.",
  "saint-sebastian/defeated": "Only the bottom row fourth Saint Sebastian with comic toy arrows stuck to his drape. Portrait 2:3 canvas. Same orientation as reference. Compact pose with entire figure visible including feet or cloud. Comically dazed with BOTH eyes replaced by big bold dark X marks, slack mouth, tongue out, slumped but still upright. Any existing halo knocked askew to one side. No gore."
}
```

### Which sheet each sprite uses as Image 1

```json
{
  "ox": "cast-2",
  "donkey": "cast-2",
  "angel-harp": "cast-2",
  "judas": "cast-2",
  "magi-melchior": "cast-2",
  "magi-caspar": "cast-2",
  "magi-balthazar": "cast-2",
  "saint-peter": "cast-2",
  "saint-paul": "cast-2",
  "saint-john": "cast-2",
  "saint-andrew": "cast-2",
  "saint-thomas": "cast-2",
  "pope": "cast-3",
  "cardinal": "cast-3",
  "bishop": "cast-3",
  "priest": "cast-3",
  "friar": "cast-3",
  "monk": "cast-3",
  "nun": "cast-3",
  "altar-boy": "cast-3",
  "angel-trumpet": "cast-3",
  "saint-lucy": "cast-3",
  "saint-rita": "cast-3",
  "saint-sebastian": "cast-3"
}
```

## Prompts to merge into `assets/prompts/scenery.json`

```json
{
  "results-win": "Paint a full bleed 16:9 horizontal celebratory background. Heaven bursting open: a radiant warm golden glow at top center with broad god rays fanning across a lapis to lavender sky, two enormous ornate golden angelic trumpets with plain hanging red banners entering from the upper left and upper right corners and pointing up toward the light, a thick bank of fluffy ivory clouds along the bottom edge, a few tiny gold sparkles. Joyful, triumphant, slightly over the top. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders or interface. Layered silhouettes, broad flat cel shading, delicate colored outlines, no black. Keep the whole central area calm, soft and low in detail because a text panel and three buttons sit there; put the interest at the edges and corners.",
  "results-lose": "Paint a full bleed 16:9 horizontal gloomy background. Stormy dusk sky in plum, aubergine and rust red with heavy drifting clouds, a pale sun sinking low behind the clouds on the left, the bare rocky hill of Golgotha in the left third with three tall plain empty wooden crosses in silhouette, low dark hills across the bottom, faint pale lightning far away on the right. Melancholy but comic-book, not scary. Use the reference for cartoon design language and palette only. No characters, people, animals, writing, borders or interface. Layered silhouettes, broad flat cel shading, delicate colored outlines, no black. Keep the whole central area calm, soft and low in detail because a text panel and three buttons sit there; put the interest at the edges and corners."
}
```

The results screen draws a translucent panel with the title, stars and score in the centre and three buttons underneath. The image must leave that area calm. Over the painted background the game adds only sparkles (win) or lightning flashes (lose).

## Example `characters.json` entry

```json
{
  "saint-peter": {
    "width": 256,
    "height": 384,
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "physics": {
      "shape": "capsule",
      "width": 42,
      "height": 84
    },
    "states": {
      "idle": "characters/saint-peter/idle.png",
      "damaged": "characters/saint-peter/damaged.png",
      "defeated": "characters/saint-peter/defeated.png"
    }
  },
  "ox": {
    "width": 384,
    "height": 256,
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "physics": {
      "shape": "capsule",
      "width": 70,
      "height": 66
    },
    "states": {
      "idle": "characters/ox/idle.png",
      "damaged": "characters/ox/damaged.png",
      "defeated": "characters/ox/defeated.png"
    }
  }
}
```

`physics` here is the code's default. The tool will write the value measured from the image.

## Audio (optional)

All sounds are already synthesized in code. A file at `public/assets/audio/{id}.mp3` (or `.ogg` / `.wav`) replaces the synthesized version of that id. The ids and durations are in [ASSET_CONTRACT.md](ASSET_CONTRACT.md#audio-optional). Use only CC0 or public-domain files (or files that allow commercial use without attribution) and record source and license in `public/assets/CREDITS.md`.

| Id                         | What to look for                                                                         | Where                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `music-menu`, `music-game` | Light medieval or baroque loop (lute, harpsichord, little organ), 30–90 s, seamless loop | OpenGameArt.org (CC0 filter), Pixabay Music, Musopen.org (public domain)                         |
| `alleluia`                 | Short choral "alleluia", 2–4 s                                                           | Freesound.org with the "Creative Commons 0" filter, search "choir alleluia" / "hallelujah choir" |
| `win`                      | Short trumpet fanfare, 3–6 s                                                             | Freesound (CC0) "fanfare trumpet", Kenney.nl (CC0 packs)                                         |
| `lose`                     | Sad organ or "sad trombone", 2–4 s                                                       | Freesound (CC0) "sad trombone", "organ minor chord"                                              |
| `grunt`                    | Pig grunt/squeal, short                                                                  | Freesound (CC0) "pig grunt", "pig oink"                                                          |
| `stretch`, `launch`        | Elastic stretch, slingshot release                                                       | Freesound (CC0) "rubber band stretch", "slingshot"                                               |
| `hit`, `break`             | Wood / stone / glass impacts                                                             | Kenney.nl "Impact Sounds" (CC0)                                                                  |
| `enemy`, `boom`            | Comic "poof", cartoon explosion                                                          | Kenney.nl, Freesound (CC0)                                                                       |

Short sounds: mono, 44.1 kHz, trimmed to the start of the sound, normalized to about −3 dBFS. Music: stereo, 128–160 kbps, loop with no silence at the ends.
