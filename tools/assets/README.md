# Hog Almighty art

From the repository root, use Node 22 and install the isolated dependencies with `npm ci --prefix tools/assets`.

```sh
npm --prefix tools/assets run generate
npm --prefix tools/assets run generate -- --only pig-male/idle --force
node tools/assets/check.mjs --preview
```

The reproducible build starts with the original PNGs under `assets/raw`. Existing exports are skipped unless forced. Select a character ID, ID/state, world-1 through world-5, slingshot (both layers), or style-reference. Missing inputs and invalid images are reported together with a nonzero exit code. The preview goes to `assets/style/preview.png`.

## New artwork

Run `node tools/assets/generate.mjs --only boss-god/phase3-idle --prompt` for the exact built-in image generation request. Without a filter this prints one JSON record per input. Use the named sheet as the reference image and the requested transparency setting. Save the original PNG at the record's raw path, then run the filtered build with --force. The CLI itself makes no model calls. The approved sheet is also preserved in assets/raw. A fresh generation may differ visually.

## Measurements

Character dimensions are texture pixels. Anchors are normalized, centered for projectiles and bottom-centered for the other characters. Physics uses the idle alpha mask at the game's display scale. Circle radius comes from equivalent area. Capsules use occupied height and mean occupied width. Display sizes in sprites.mjs mirror the game defaults. The front slingshot layer is the right fork. Both layers share the same 320 × 480 canvas.

## Kenney blocks

Keep the original CC0 archive at `assets/vendor/kenney-physics/kenney_physics-assets.zip`. The build reads PNG entries with the system `unzip` executable. It preserves compatible originals byte for byte and uses Sharp for rotations and resizing. The source indices in `blocks.mjs` reflect the different numbering for each material.

Use `node tools/assets/generate.mjs --only blocks --force` for all 96 textures, or select a specific ID or state such as `--only wood-plank-long/damaged`. The regular build includes blocks. The preview check also writes `assets/style/blocks.png` with intact, damaged and broken rows for each material.

## Additional casts and results

The cast-2 and cast-3 requests use the original style-reference. The character-to-sheet lookup lives in `assets/prompts/sheets.json`. Build both sheets before generating their individual sprites. Ox and donkey have horizontal 384 × 256 canvases. Other new characters use 256 × 384. All 24 use bottom-centred anchors. Results backgrounds use the same opaque 1920 × 1080 export as the worlds.

```sh
node tools/assets/generate.mjs --only cast-2 --prompt
node tools/assets/generate.mjs --only ox/idle --prompt
node tools/assets/generate.mjs --only results-win --force
node tools/assets/check.mjs --preview
```

The check produces a separate contact sheet for each additional cast in `assets/style/cast-N-preview.png`. Each group of three shows idle, damaged and defeated.

## Music

Run `node tools/assets/music.mjs` to rebuild a missing gameplay loop. Add `--menu` to include the alternate original menu composition. Existing files are preserved unless `--force` is set. This optional step uses FFmpeg with libmp3lame. Each score is rendered directly from scale degrees with synthetic paired strings, organ and drum. Notes and reflections wrap across the loop boundary. The MP3s are stereo at 44.1 kHz and 160 kbps.
