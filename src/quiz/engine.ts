/**
 * Quiz state machine. Pure: no DOM, no timers, no storage.
 * Time is passed in as `now` (ms), so everything is unit-testable.
 *
 *   asking ──answer()──▶ feedback ──next()──▶ asking … ──▶ done
 */
import type { AlphabetId } from '../alphabets';
import { wordMatches, spellProgress } from './matching';
import type { Question, QuizMode } from './questions';
import { pointsFor } from './scoring';

export interface AnswerRecord {
  /** Letter(s) this answer counts towards, for mastery tracking. */
  letters: string[];
  correct: boolean;
  ms: number;
}

export interface QuizState {
  status: 'asking' | 'feedback' | 'done';
  mode: QuizMode;
  alphabet: AlphabetId;
  questions: Question[];
  index: number;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  answered: number;
  startedAt: number;
  askedAt: number;
  /** Blitz: round ends when this much time has passed. null = fixed length. */
  timeLimitMs: number | null;
  last: { correct: boolean; points: number; expected: string } | null;
  history: AnswerRecord[];
}

export interface StartOptions {
  mode: QuizMode;
  alphabet: AlphabetId;
  questions: Question[];
  now: number;
  timeLimitMs?: number | null;
}

export function startQuiz(o: StartOptions): QuizState {
  return {
    status: o.questions.length ? 'asking' : 'done',
    mode: o.mode,
    alphabet: o.alphabet,
    questions: o.questions,
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    answered: 0,
    startedAt: o.now,
    askedAt: o.now,
    timeLimitMs: o.timeLimitMs ?? null,
    last: null,
    history: [],
  };
}

export function currentQuestion(s: QuizState): Question | undefined {
  return s.questions[s.index];
}

export function expectedText(q: Question): string {
  return q.mode === 'spell' ? q.answer.join(' ') : q.answer;
}

export function isCorrect(q: Question, input: string): boolean {
  switch (q.mode) {
    case 'letter-to-word':
      return wordMatches(input, q.answer);
    case 'word-to-letter':
    case 'listen':
      return input.trim().toUpperCase() === q.answer;
    case 'spell':
      return spellProgress(input, q.answer).every(Boolean);
  }
}

export function timeLeft(s: QuizState, now: number): number | null {
  return s.timeLimitMs === null ? null : Math.max(0, s.timeLimitMs - (now - s.startedAt));
}

export function answer(s: QuizState, input: string, now: number): QuizState {
  const q = currentQuestion(s);
  if (s.status !== 'asking' || !q) return s;
  const ms = now - s.askedAt;
  const correct = isCorrect(q, input);
  const streak = correct ? s.streak + 1 : 0;
  // Spell mode: scale points by word length so long words are worth more.
  const scale = q.mode === 'spell' ? q.letters.length / 2 : 1;
  const points = Math.round(pointsFor(correct, q.mode === 'spell' ? ms / q.letters.length : ms, streak) * scale);

  return {
    ...s,
    status: 'feedback',
    score: s.score + points,
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    correctCount: s.correctCount + (correct ? 1 : 0),
    answered: s.answered + 1,
    last: { correct, points, expected: expectedText(q) },
    history: [...s.history, { letters: q.mode === 'spell' ? q.letters : [q.letter], correct, ms }],
  };
}

/** Skip counts as a wrong answer. */
export function skip(s: QuizState, now: number): QuizState {
  return answer(s, '\u0000', now);
}

export function next(s: QuizState, now: number): QuizState {
  if (s.status !== 'feedback') return s;
  const index = s.index + 1;
  const outOfTime = s.timeLimitMs !== null && now - s.startedAt >= s.timeLimitMs;
  if (index >= s.questions.length || outOfTime) return { ...s, index, status: 'done' };
  return { ...s, index, status: 'asking', askedAt: now, last: null };
}

/** Blitz: end the round early when the clock runs out. */
export function tick(s: QuizState, now: number): QuizState {
  if (s.status === 'asking' && timeLeft(s, now) === 0) return { ...s, status: 'done' };
  return s;
}

export function accuracy(s: QuizState): number {
  return s.answered === 0 ? 0 : s.correctCount / s.answered;
}
