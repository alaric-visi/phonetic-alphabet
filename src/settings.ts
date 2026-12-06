import { ALPHABETS, DEFAULT_OPTIONS, type AlphabetId, type LookupOptions } from './alphabets';
import { readJSON, store, writeJSON } from './storage';
import { isTheme, type Theme } from './theme';

const KEY = 'phonetic.settings';

export interface Settings extends LookupOptions {
  theme: Theme;
}
type Listener = (s: Settings) => void;

export function sanitizeSettings(raw: Partial<Settings>): Settings {
  const alphabet: AlphabetId = raw.alphabet && raw.alphabet in ALPHABETS ? raw.alphabet : DEFAULT_OPTIONS.alphabet;
  return { alphabet, aviationDigits: raw.aviationDigits === true, theme: isTheme(raw.theme) ? raw.theme : 'auto' };
}

let current: Settings = sanitizeSettings(readJSON<Partial<Settings>>(store, KEY, {}));
const listeners = new Set<Listener>();

export const settings = {
  get: (): Settings => current,
  set(patch: Partial<Settings>): void {
    current = sanitizeSettings({ ...current, ...patch });
    writeJSON(store, KEY, current);
    listeners.forEach((l) => l(current));
  },
  subscribe(l: Listener): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
