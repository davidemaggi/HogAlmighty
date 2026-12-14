import { createLogger } from '../util/logger';

/** Minimal key/value backend so persistence can move to Tauri/IndexedDB later. */
export interface StorageBackend {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export class MemoryStorage implements StorageBackend {
  private readonly data = new Map<string, string>();
  get(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  set(key: string, value: string): void {
    this.data.set(key, value);
  }
  remove(key: string): void {
    this.data.delete(key);
  }
}

const log = createLogger('storage');

/** localStorage wrapper that never throws (private mode, quota, disabled storage). */
export class LocalStorageBackend implements StorageBackend {
  constructor(private readonly storage: Storage) {}
  get(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch (err) {
      log.warn(`read ${key} failed`, err);
      return null;
    }
  }
  set(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch (err) {
      log.warn(`write ${key} failed`, err);
    }
  }
  remove(key: string): void {
    try {
      this.storage.removeItem(key);
    } catch (err) {
      log.warn(`remove ${key} failed`, err);
    }
  }
}

/** Best available backend for the current environment. */
export function defaultStorage(): StorageBackend {
  try {
    if (typeof globalThis.localStorage !== 'undefined')
      return new LocalStorageBackend(globalThis.localStorage);
  } catch {
    // Accessing localStorage can throw (e.g. sandboxed iframes).
  }
  return new MemoryStorage();
}
