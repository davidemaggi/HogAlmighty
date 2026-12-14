import type { ContentRegistry } from '../data/registry';
import type { Level } from '../data/schemas';
import { parseLevel } from '../data/level';
import { generateValidLevel } from '../gen';
import type { CampaignDay } from './calendar';

export type HandmadeLevels = Readonly<Record<string, unknown>>;

/**
 * Resolve the playable level for a calendar day. Generated days use the day's
 * stable seed and get the saint's name and season world. Boss feasts are not
 * implemented yet: they use a harder generated level as a placeholder.
 */
export async function resolveDayLevel(
  day: CampaignDay,
  reg: ContentRegistry,
  handmade: HandmadeLevels,
): Promise<Level> {
  if (day.source.kind === 'handmade') {
    const raw = handmade[day.source.levelId];
    if (raw === undefined) throw new Error(`Hand-made level ${day.source.levelId} is not bundled`);
    return parseLevel(raw, reg);
  }
  return generateValidLevel(
    {
      seed: day.source.seed,
      difficulty: day.source.difficulty,
      richness: day.source.richness,
      id: day.levelId,
      name: day.title,
      world: day.world,
    },
    reg,
  );
}
