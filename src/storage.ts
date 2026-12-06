/** localStorage wrapper that never throws (private mode, sandboxed iframes). */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const memory = new Map<string, string>();

export const store: KeyValueStore = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memory.set(key, value);
    }
  },
};

export function readJSON<T>(s: KeyValueStore, key: string, fallback: T): T {
  const raw = s.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(s: KeyValueStore, key: string, value: unknown): void {
  s.set(key, JSON.stringify(value));
}
