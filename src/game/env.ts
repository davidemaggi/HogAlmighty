/** Dev unlock: `?dev=1` in the URL or `VITE_DEV_UNLOCK=1` at build time. */
export function isDevUnlocked(): boolean {
  if (import.meta.env.VITE_DEV_UNLOCK === '1') return true;
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('dev') === '1';
  } catch {
    return false;
  }
}

/** Non-gameplay entropy (e.g. picking an Endless seed). Gameplay itself is seeded. */
export function freshSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] ?? 1;
}
