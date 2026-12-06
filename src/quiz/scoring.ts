export const BASE_POINTS = 100;
export const MAX_SPEED_BONUS = 50;
/** Answers slower than this get no speed bonus. */
export const SPEED_WINDOW_MS = 8000;

export function speedBonus(ms: number): number {
  if (ms <= 0) return MAX_SPEED_BONUS;
  return Math.max(0, Math.round(MAX_SPEED_BONUS * (1 - ms / SPEED_WINDOW_MS)));
}

/** ×1 for answers 1–3 of a streak, ×2 for 4–6, ×3 from 7 on. */
export function multiplier(streak: number): number {
  if (streak <= 0) return 1;
  return Math.min(3, 1 + Math.floor((streak - 1) / 3));
}

export function pointsFor(correct: boolean, ms: number, streakAfter: number): number {
  if (!correct) return 0;
  return (BASE_POINTS + speedBonus(ms)) * multiplier(streakAfter);
}
