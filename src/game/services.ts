import type { AssetManifest } from '../assets';
import type { CampaignDay } from '../core/campaign';
import type { ContentRegistry } from '../core/data/registry';
import type { ProgressStore } from '../core/persistence';

/** Long-lived game services, created once by the Preload scene. */
export interface Services {
  registry: ContentRegistry;
  manifest: AssetManifest;
  progress: ProgressStore;
  campaign: readonly CampaignDay[];
  year: number;
  devUnlocked: boolean;
}

let current: Services | null = null;

export function setServices(s: Services): void {
  current = s;
}

export function services(): Services {
  if (!current) throw new Error('Services not initialised (Preload scene has not run)');
  return current;
}
