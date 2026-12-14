import { z } from 'zod';
import type { BehaviorContext, BehaviorDefinition } from './types';

const Params = z.object({
  radius: z.number().positive().default(180),
  /** Box2D impulse per metre of exposed perimeter, N·s/m. */
  impulse: z.number().positive().default(9),
  /** Damage at the centre, linear falloff to 0 at `radius`. */
  damage: z.number().positive().default(120),
  /** Seconds after first impact before auto-detonation. */
  fuseAfterImpact: z.number().min(0).default(1.2),
});
type Params = z.infer<typeof Params>;

/** Boar ability: detonate on tap, or automatically shortly after the first impact. */
export const explodeBehavior: BehaviorDefinition<Params> = {
  id: 'explode',
  parseParams: (raw) => Params.parse(raw),
  create: () => {
    let fuse: number | undefined;
    let exploded = false;
    const detonate = ({ sim, self, params }: BehaviorContext<Params>): void => {
      if (exploded || !self.alive) return;
      exploded = true;
      sim.explode(self, self.x, self.y, params.radius, params.impulse, params.damage);
      sim.remove(self);
    };
    return {
      onTap(ctx) {
        if (exploded) return false;
        detonate(ctx);
        return true;
      },
      onImpact(ctx) {
        fuse ??= ctx.params.fuseAfterImpact;
      },
      onUpdate(ctx, dt) {
        if (fuse === undefined || exploded) return;
        fuse -= dt;
        if (fuse <= 0) detonate(ctx);
      },
      isBusy: () => fuse !== undefined && !exploded,
    };
  },
};
