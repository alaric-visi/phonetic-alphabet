import { LETTERS, type AlphabetId } from '../alphabets';
import { readJSON, writeJSON, type KeyValueStore } from '../storage';

export interface LetterStats {
  attempts: number;
  correct: number;
  /** Running mean of response time for correct answers, in ms. */
  avgMs: number;
}

export type Mastery = Record<string, LetterStats>;

const key = (alphabet: AlphabetId) => `phonetic.mastery.${alphabet}`;

export function emptyStats(): LetterStats {
  return { attempts: 0, correct: 0, avgMs: 0 };
}

export function loadMastery(s: KeyValueStore, alphabet: AlphabetId): Mastery {
  return readJSON<Mastery>(s, key(alphabet), {});
}

export function saveMastery(s: KeyValueStore, alphabet: AlphabetId, m: Mastery): void {
  writeJSON(s, key(alphabet), m);
}

export function record(m: Mastery, letter: string, correct: boolean, ms: number): Mastery {
  const prev = m[letter] ?? emptyStats();
  const next: LetterStats = {
    attempts: prev.attempts + 1,
    correct: prev.correct + (correct ? 1 : 0),
    avgMs: correct ? (prev.avgMs * prev.correct + ms) / (prev.correct + 1) : prev.avgMs,
  };
  return { ...m, [letter]: next };
}

/** 0…1 — how well a letter is known. Needs a few attempts before it can reach 1. */
export function masteryScore(stats: LetterStats | undefined): number {
  if (!stats || stats.attempts === 0) return 0;
  const accuracy = stats.correct / stats.attempts;
  const confidence = Math.min(1, stats.attempts / 5);
  const speed = stats.correct === 0 ? 0 : stats.avgMs <= 2500 ? 1 : stats.avgMs >= 8000 ? 0.4 : 1 - ((stats.avgMs - 2500) / 5500) * 0.6;
  return accuracy * confidence * speed;
}

/** Question-picking weight: weak or unseen letters come up more often. */
export function weightFor(stats: LetterStats | undefined): number {
  if (!stats || stats.attempts === 0) return 2.5;
  return 1 + (1 - masteryScore(stats)) * 4;
}

/** Letters sorted weakest first (for "practise weak letters"). */
export function weakestLetters(m: Mastery, count: number): string[] {
  return [...LETTERS].sort((a, b) => masteryScore(m[a]) - masteryScore(m[b])).slice(0, count);
}
