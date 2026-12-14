import { beforeAll, describe, expect, it } from 'vitest';
import level1 from '../../../levels/day-01-01.json';
import level2 from '../../../levels/day-01-02.json';
import { setLogLevel } from '../../util/logger';
import { createSimulation, runTurn } from '../../headless';
import { aimAt } from '../aim';

beforeAll(() => setLogLevel('silent'));

type Strategy = 'direct' | 'lob';

/** Naive bot: aims at the first living enemy each turn, taps abilities near the target. */
async function botPlay(level: unknown, strategy: Strategy) {
  const sim = await createSimulation(level);
  sim.advance(70);
  // read through a function: TS would otherwise keep the narrowed phase across launch()
  const phase = () => sim.phase;
  while (phase() === 'aiming') {
    const target = [...sim.entities()].find((e) => e.kind === 'enemy' && e.alive)!;
    const angleRange: [number, number] = strategy === 'lob' ? [-80, -50] : [-50, 30];
    const sol = aimAt(sim.slingshot, target, sim.config, { floorY: sim.level.groundY, angleRange });
    sim.launch(sol.pull);
    for (let i = 0; i < 60 * 10 && phase() === 'flying'; i++) {
      const pig = sim.activePig;
      if (pig?.alive && !pig.abilityUsed && Math.hypot(pig.x - target.x, pig.y - target.y) < 120)
        sim.activateAbility();
      sim.step();
    }
    runTurn(sim);
  }
  const r = sim.result();
  sim.destroy();
  return r;
}

describe('hand-made levels are beatable by a naive bot', () => {
  for (const level of [level1, level2]) {
    it(level.id, async () => {
      const results = [await botPlay(level, 'direct'), await botPlay(level, 'lob')];
      expect(
        results.some((r) => r.won),
        JSON.stringify(results),
      ).toBe(true);
    });
  }
});
