export const WIDTH = 1920;
export const HEIGHT = 1080;

export const COLORS = {
  ink: 0x2b1a2f,
  cream: 0xfff4e0,
  pink: 0xf38fa6,
  gold: 0xe7b53c,
  lapis: 0x2f4f9e,
  sienna: 0xa0522d,
  locked: 0x6b6170,
  panel: 0x3a2742,
} as const;

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Sky/ground palettes per world (0 = Endless Purgatory) for the procedural backdrop. */
export const WORLD_PALETTE: Record<
  number,
  { skyTop: number; skyBottom: number; ground: number; hills: number }
> = {
  0: { skyTop: 0x2a0f1e, skyBottom: 0x8a3b2a, ground: 0x3b2a2a, hills: 0x5a2d2d },
  1: { skyTop: 0x9cc3e6, skyBottom: 0xe8f1f8, ground: 0xdde6ee, hills: 0xb9cad8 },
  2: { skyTop: 0x8fd0f0, skyBottom: 0xe9f7e0, ground: 0x6fae4f, hills: 0x93c86a },
  3: { skyTop: 0x5fb8ef, skyBottom: 0xfff1c4, ground: 0xc9a35a, hills: 0xe0be6e },
  4: { skyTop: 0xe4a46a, skyBottom: 0xf7dfb8, ground: 0x8a6a3a, hills: 0xb8743a },
  5: { skyTop: 0x1d2550, skyBottom: 0x52518a, ground: 0xe8eef5, hills: 0x9fa9c8 },
};
