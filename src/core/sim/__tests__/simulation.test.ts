import { beforeAll, describe, expect, it } from 'vitest';
import level1 from '../../../levels/day-01-01.json';
import level2 from '../../../levels/day-01-02.json';
import { setLogLevel } from '../../util/logger';
import { createSimulation, runTurn } from '../../headless';
import { aimAt } from '../aim';
import { DEFAULT_SIM_CONFIG } from '../config';
import type { LevelInput } from '../../data/schemas';
import type { Simulation } from '../Simulation';
import { BehaviorRegistry, createDefaultBehaviorRegistry } from '../behaviors/registry';
import { blowsFromImpulse } from '../scoring';
import { MATERIALS } from '../../data/materials';

beforeAll(() => setLogLevel('silent'));

const snapshot = (sim: Simulation) =>
  [...sim.entities()].filter((e) => e.alive).map((e) => ({ id: e.id, x: e.x, y: e.y, angle: e.angle }));

function aimAtEnemy(sim: Simulation, index = 0) {
  const enemies = [...sim.entities()].filter((e) => e.kind === 'enemy' && e.alive);
  const target = enemies[index]!;
  return aimAt(sim.slingshot, target, sim.config, { floorY: sim.level.groundY }).pull;
}

const simpleLevel = (over: Partial<LevelInput> = {}): LevelInput => ({
  version: 1,
  id: 'test-simple',
  name: 'Simple',
  world: 1,
  parScore: 5000,
  bounds: { width: 2000, height: 1200 },
  groundY: 1080,
  slingshot: { x: 300, y: 900 },
  pigs: ['pig', 'pig'],
  blocks: [],
  enemies: [{ type: 'robed-man', x: 1000, y: 1040 }],
  ...over,
});

describe('hand-made levels', () => {
  for (const lvl of [level1, level2]) {
    it(`${lvl.id} stands still without input`, async () => {
      const sim = await createSimulation(lvl);
      sim.advance(10); // let contacts settle
      const before = snapshot(sim);
      sim.advance(60 * 5);
      const after = snapshot(sim);
      expect(after.length).toBe(before.length);
      for (const b of before) {
        const a = after.find((e) => e.id === b.id)!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(3);
        expect(Math.abs(a.angle - b.angle)).toBeLessThan(0.02);
      }
      expect(sim.score).toBe(0);
      expect(sim.phase).toBe('aiming');
      sim.destroy();
    });
  }
});

describe('Simulation', () => {
  it('wins when the only enemy is hit, awarding unused-pig bonus and stars', async () => {
    const sim = await createSimulation(simpleLevel());
    sim.advance(70);
    expect(sim.launch(aimAtEnemy(sim))).toBe(true);
    expect(sim.phase).toBe('flying');
    runTurn(sim);
    expect(sim.phase).toBe('won');
    const r = sim.result();
    expect(r.won).toBe(true);
    expect(r.pigsLeft).toBe(1);
    expect(r.score).toBe(5000 + DEFAULT_SIM_CONFIG.unusedPigBonus);
    expect(r.stars).toBe(3);
    sim.destroy();
  });

  it('lets the next pig launch after the reload time, while the previous one still flies', async () => {
    const sim = await createSimulation(simpleLevel({ pigs: ['pig', 'pig', 'pig'] }));
    sim.advance(70);
    expect(sim.launch({ x: 140, y: 40 })).toBe(true); // backwards and up: still airborne for a while
    expect(sim.canLaunch).toBe(false);
    expect(sim.launch({ x: -100, y: 0 })).toBe(false);
    sim.advance(Math.ceil(DEFAULT_SIM_CONFIG.reloadTime / DEFAULT_SIM_CONFIG.dt) + 1);
    expect(sim.phase).toBe('flying');
    expect(sim.canLaunch).toBe(true);
    expect(sim.launch(aimAtEnemy(sim))).toBe(true);
    expect(sim.pigsRemaining.length).toBe(1);
    runTurn(sim);
    expect(sim.phase).toBe('won');
    expect([...sim.entities()].filter((e) => e.kind === 'pig' && e.alive)).toHaveLength(0);
    sim.destroy();
  });

  it('loses when pigs run out', async () => {
    const sim = await createSimulation(simpleLevel({ pigs: ['pig'] }));
    sim.advance(70);
    sim.launch({ x: 140, y: 0 }); // shoots backwards, off the level
    runTurn(sim);
    expect(sim.phase).toBe('lost');
    expect(sim.result().stars).toBe(0);
    sim.destroy();
  });

  it('rejects launches that are too weak or out of phase', async () => {
    const sim = await createSimulation(simpleLevel());
    expect(sim.launch({ x: -5, y: 0 })).toBe(false);
    expect(sim.launch({ x: -100, y: 20 })).toBe(true);
    expect(sim.launch({ x: -100, y: 20 })).toBe(false);
    sim.destroy();
  });

  it('is deterministic: same inputs → same outcome', async () => {
    const play = async () => {
      const sim = await createSimulation(level2);
      sim.advance(70);
      const shots = [aimAtEnemy(sim, 0), aimAtEnemy(sim, 1), aimAtEnemy(sim, 1)];
      const trace: number[] = [];
      for (const pull of shots) {
        if (sim.phase !== 'aiming') break;
        sim.launch(pull);
        for (let i = 0; i < 40; i++) sim.step();
        sim.activateAbility();
        runTurn(sim);
        trace.push(sim.score, ...snapshot(sim).flatMap((e) => [e.x, e.y, e.angle]));
      }
      const out = { trace, result: sim.result(), steps: sim.steps };
      sim.destroy();
      return out;
    };
    const a = await play();
    const b = await play();
    expect(a).toEqual(b);
    expect(a.result.score).toBeGreaterThan(0);
  });

  it('hog dash increases speed once', async () => {
    const sim = await createSimulation(simpleLevel({ pigs: ['hog'] }));
    sim.launch({ x: -100, y: 60 });
    sim.advance(10);
    const pig = sim.activePig!;
    const before = Math.hypot(pig.vx, pig.vy);
    expect(sim.activateAbility()).toBe(true);
    sim.step();
    expect(Math.hypot(pig.vx, pig.vy)).toBeGreaterThan(before * 1.5);
    expect(sim.activateAbility()).toBe(false);
    sim.destroy();
  });

  it('boar explodes on tap, damaging nearby blocks and enemies', async () => {
    const sim = await createSimulation(
      simpleLevel({
        pigs: ['boar'],
        blocks: [{ block: 'wood-block', x: 700, y: 1045 }],
        enemies: [{ type: 'robed-man', x: 800, y: 1040 }],
      }),
    );
    sim.advance(70);
    const destroyed: string[] = [];
    let explosions = 0;
    sim.events.on('destroyed', ({ entity }) => destroyed.push(entity.kind));
    sim.events.on('explosion', () => explosions++);
    sim.launch(aimAt(sim.slingshot, { x: 740, y: 1000 }, sim.config, { floorY: 1080 }).pull);
    for (
      let i = 0;
      i < 400 && sim.activePig?.alive && Math.hypot(sim.activePig.x - 740, sim.activePig.y - 1000) > 90;
      i++
    )
      sim.step();
    expect(sim.activateAbility()).toBe(true);
    expect(explosions).toBe(1);
    runTurn(sim);
    expect(destroyed).toContain('enemy');
    expect(sim.phase).toBe('won');
    sim.destroy();
  });

  it('boar self-detonates after impact without input', async () => {
    const sim = await createSimulation(simpleLevel({ pigs: ['boar', 'pig'] }));
    sim.advance(70);
    let explosions = 0;
    sim.events.on('explosion', () => explosions++);
    sim.launch({ x: -60, y: -20 }); // short lob into the ground
    runTurn(sim);
    expect(explosions).toBe(1);
    sim.destroy();
  });

  it('isolates errors thrown by behaviors', async () => {
    const behaviors = createDefaultBehaviorRegistry().register({
      id: 'faulty',
      parseParams: () => ({}),
      create: () => ({
        onTurnStart() {
          throw new Error('boom');
        },
      }),
    });
    const sim = await createSimulation(simpleLevel(), {
      behaviors,
      registry: (await import('../../data/registry')).createContentRegistry({
        enemies: [
          {
            id: 'faulty-man',
            name: 'F',
            characterId: 'robed-man',
            hp: 5,
            impactThreshold: 1,
            density: 1,
            friction: 0.5,
            restitution: 0,
            score: 1,
            behaviors: [{ id: 'faulty' }],
          },
        ],
      }),
    });
    expect(sim.phase).toBe('aiming');
    sim.destroy();
    expect(new BehaviorRegistry().has('dash')).toBe(false);
  });

  it('defeats enemies that leave the world bounds', async () => {
    const sim = await createSimulation(
      simpleLevel({
        enemies: [{ type: 'robed-man', x: 1990, y: 1040 }],
        bounds: { width: 2000, height: 1200 },
      }),
    );
    const enemy = [...sim.entities()].find((e) => e.kind === 'enemy')!;
    // shove it off the right edge
    (sim as unknown as { api: { setVelocity: (e: unknown, x: number, y: number) => void } }).api.setVelocity(
      enemy,
      2000,
      -200,
    );
    sim.advance(120);
    expect(enemy.alive).toBe(false);
    sim.destroy();
  });
});

describe('material blows', () => {
  it('turns impulses into blows', () => {
    expect(blowsFromImpulse(2.9, 3, 6)).toBe(0);
    expect(blowsFromImpulse(3, 3, 6)).toBe(1);
    expect(blowsFromImpulse(14.9, 3, 6)).toBe(2);
    expect(blowsFromImpulse(15, 3, 6)).toBe(3);
    expect(blowsFromImpulse(2, 3, 6, 2)).toBe(1);
  });

  it('gives each material its blow count and keeps glass the easiest to crack', () => {
    const m = Object.fromEntries(MATERIALS.map((x) => [x.id, x]));
    expect(m.wood!.hits).toBe(1);
    expect(m.glass!.hits).toBe(2);
    expect(m.stone!.hits).toBe(5);
    expect(m.glass!.impactThreshold).toBeLessThan(m.wood!.impactThreshold);
  });
});
