/**
 * Daily challenge: the same 10 mixed questions for everyone on a given
 * day (per alphabet), one attempt, Wordle-style shareable result.
 */
import { ALPHABETS, type AlphabetId } from '../alphabets';
import { readJSON, writeJSON, type KeyValueStore } from '../storage';
import { generateQuestions, type Question } from './questions';
import { createRng, shuffle } from './rng';

/** Day 1 of the challenge. */
const EPOCH = Date.UTC(2026, 11, 1);

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor((Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - EPOCH) / 86_400_000) + 1;
}

/** FNV-1a string hash → 32-bit seed. */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function generateDaily(key: string, alphabet: AlphabetId): Question[] {
  const rng = createRng(hashSeed(`${key}:${alphabet}`));
  const base = { alphabet, mastery: {} };
  return shuffle(rng, [
    ...generateQuestions({ ...base, mode: 'letter-to-word', count: 4 }, rng),
    ...generateQuestions({ ...base, mode: 'word-to-letter', count: 4 }, rng),
    ...generateQuestions({ ...base, mode: 'spell', count: 2 }, rng),
  ]);
}

export interface DailyResult {
  score: number;
  grid: boolean[];
}

const key = (alphabet: AlphabetId, date: string) => `phonetic.daily.${alphabet}.${date}`;

export function loadDaily(s: KeyValueStore, alphabet: AlphabetId, date: string): DailyResult | null {
  return readJSON<DailyResult | null>(s, key(alphabet, date), null);
}

export function saveDaily(s: KeyValueStore, alphabet: AlphabetId, date: string, r: DailyResult): void {
  writeJSON(s, key(alphabet, date), r);
}

export function shareText(date: string, alphabet: AlphabetId, r: DailyResult): string {
  const correct = r.grid.filter(Boolean).length;
  return [
    `Phonetic Daily #${dayNumber(date)} · ${ALPHABETS[alphabet].name}`,
    r.grid.map((ok) => (ok ? '🟩' : '🟥')).join(''),
    `${correct}/${r.grid.length} · ${r.score.toLocaleString('en-GB')} pts`,
  ].join('\n');
}
