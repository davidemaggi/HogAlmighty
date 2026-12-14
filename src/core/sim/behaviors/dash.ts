import { z } from 'zod';
import type { BehaviorDefinition } from './types';

const Params = z.object({
  speedMultiplier: z.number().positive().default(1.8),
  /** px/s; the dash never goes slower than this. */
  minSpeed: z.number().positive().default(1200),
});

/** Hog ability: tap in flight (before first impact) to boost along the current heading. */
export const dashBehavior: BehaviorDefinition<z.infer<typeof Params>> = {
  id: 'dash',
  parseParams: (raw) => Params.parse(raw),
  create: () => ({
    onTap({ sim, self, params }) {
      if (self.kind !== 'pig' || self.hasImpacted || self.abilityUsed) return false;
      const speed = Math.hypot(self.vx, self.vy);
      if (speed < 1) return false;
      const target = Math.max(speed * params.speedMultiplier, params.minSpeed);
      sim.setVelocity(self, (self.vx / speed) * target, (self.vy / speed) * target);
      sim.fx('dash', { x: self.x, y: self.y, entityId: self.id });
      return true;
    },
  }),
};
