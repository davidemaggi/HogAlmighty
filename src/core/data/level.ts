import { LevelSchema, formatZodError, type Level } from './schemas';
import { checkLevelReferences, type ContentRegistry } from './registry';

export class LevelValidationError extends Error {
  constructor(
    readonly levelId: string,
    readonly problems: string[],
  ) {
    super(`Invalid level "${levelId}": ${problems.join('; ')}`);
    this.name = 'LevelValidationError';
  }
}

/** Parse + reference-check a level. Throws LevelValidationError with every problem found. */
export function parseLevel(raw: unknown, reg: ContentRegistry): Level {
  const res = LevelSchema.safeParse(raw);
  const levelId =
    typeof raw === 'object' && raw && 'id' in raw ? String((raw as { id: unknown }).id) : '<unknown>';
  if (!res.success) throw new LevelValidationError(levelId, [formatZodError(res.error)]);
  const refErrors = checkLevelReferences(res.data, reg);
  if (refErrors.length) throw new LevelValidationError(res.data.id, refErrors);
  return res.data;
}
