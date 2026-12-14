import { describe, expect, it } from 'vitest';
import { createBox2DWorld } from './box2d';

async function tower(seedOffset = 0) {
  const w = await createBox2DWorld();
  w.createBody({
    kind: 'static',
    x: 1000,
    y: 1025,
    shape: { type: 'box', width: 2000, height: 50 },
    userData: 0,
  });
  const handles: number[] = [];
  for (let i = 0; i < 8; i++) {
    handles.push(
      w.createBody({
        kind: 'dynamic',
        x: 500 + seedOffset,
        y: 1000 - 35 - i * 70,
        shape: { type: 'box', width: 70, height: 70 },
        userData: i + 1,
      }),
    );
  }
  return { w, handles };
}

describe('Box2DWorld', () => {
  it('keeps a stack of boxes standing', async () => {
    const { w, handles } = await tower();
    for (let i = 0; i < 300; i++) w.step(1 / 60, 4);
    const top = w.getState(handles.at(-1)!);
    expect(Math.abs(top.x - 500)).toBeLessThan(2);
    expect(Math.abs(top.y - (1000 - 35 - 7 * 70))).toBeLessThan(3);
    w.destroy();
  });

  it('is bit-for-bit deterministic across runs', async () => {
    const run = async () => {
      const { w, handles } = await tower();
      const ball = w.createBody({
        kind: 'dynamic',
        x: 100,
        y: 700,
        shape: { type: 'circle', radius: 22 },
        density: 3,
        userData: 99,
      });
      w.setVelocity(ball, 1100, -300);
      const trace: number[] = [];
      for (let i = 0; i < 240; i++) {
        w.step(1 / 60, 4);
        for (const h of handles) {
          const s = w.getState(h);
          trace.push(s.x, s.y, s.angle);
        }
      }
      w.destroy();
      return trace;
    };
    const [a, b] = [await run(), await run()];
    expect(a).toEqual(b);
  });

  it('reports hit events with entity userData', async () => {
    const { w } = await tower();
    const ball = w.createBody({
      kind: 'dynamic',
      x: 100,
      y: 800,
      shape: { type: 'circle', radius: 22 },
      density: 3,
      userData: 42,
    });
    w.setVelocity(ball, 1200, 0);
    const seen: number[] = [];
    for (let i = 0; i < 120; i++) {
      w.step(1 / 60, 4);
      for (const h of w.hitEvents()) if (h.a === 42 || h.b === 42) seen.push(h.approachSpeed);
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(Math.max(...seen)).toBeGreaterThan(5);
    w.destroy();
  });

  it('supports capsule and polygon shapes and body removal', async () => {
    const w = await createBox2DWorld();
    const cap = w.createBody({
      kind: 'dynamic',
      x: 0,
      y: 0,
      shape: { type: 'capsule', width: 36, height: 80 },
      userData: 1,
    });
    const tri = w.createBody({
      kind: 'dynamic',
      x: 100,
      y: 0,
      shape: {
        type: 'polygon',
        points: [
          { x: 0, y: -35 },
          { x: 35, y: 35 },
          { x: -35, y: 35 },
        ],
      },
      userData: 2,
    });
    expect(w.getMass(cap)).toBeGreaterThan(0);
    expect(w.getMass(tri)).toBeGreaterThan(0);
    w.destroyBody(tri);
    expect(w.hasBody(tri)).toBe(false);
    expect(() => w.getState(tri)).toThrow();
    expect(() =>
      w.createBody({
        kind: 'dynamic',
        x: 0,
        y: 0,
        shape: {
          type: 'polygon',
          points: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
          ],
        },
        userData: 3,
      }),
    ).toThrow();
    w.destroy();
  });
});
