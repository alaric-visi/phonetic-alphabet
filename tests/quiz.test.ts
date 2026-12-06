import { NATO } from '../src/alphabets';
import { accuracy, answer, currentQuestion, next, skip, startQuiz, tick, timeLeft } from '../src/quiz/engine';
import { spellProgress, wordMatches } from '../src/quiz/matching';
import { emptyStats, masteryScore, record, weakestLetters, weightFor, loadMastery, saveMastery } from '../src/quiz/mastery';
import { generateQuestions, type Question } from '../src/quiz/questions';
import { createRng, shuffle, weightedPick } from '../src/quiz/rng';
import { multiplier, pointsFor, speedBonus } from '../src/quiz/scoring';
import type { KeyValueStore } from '../src/storage';

const memStore = (): KeyValueStore => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('shuffle keeps all items', () => {
    expect(shuffle(createRng(1), [1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
  });
  it('weightedPick never picks zero-weight items', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) expect(weightedPick(rng, ['a', 'b'], (x) => (x === 'a' ? 0 : 1))).toBe('b');
  });
});

describe('matching', () => {
  it('ignores case, spaces, hyphens and accepts variants', () => {
    expect(wordMatches(' kilo ', 'Kilo')).toBe(true);
    expect(wordMatches('xray', 'X-ray')).toBe(true);
    expect(wordMatches('Alpha', 'Alfa')).toBe(true);
    expect(wordMatches('juliet', 'Juliett')).toBe(true);
    expect(wordMatches('whisky', 'Whiskey')).toBe(true);
    expect(wordMatches('', 'Kilo')).toBe(false);
    expect(wordMatches('Lima', 'Kilo')).toBe(false);
  });
  it('reports per-word spell progress', () => {
    expect(spellProgress('charlie ALPHA', ['Charlie', 'Alfa', 'Bravo'])).toEqual([true, true, false]);
    expect(spellProgress('charlie, alfa, bravo', ['Charlie', 'Alfa', 'Bravo'])).toEqual([true, true, true]);
  });
});

describe('scoring', () => {
  it('gives a speed bonus that decays to zero', () => {
    expect(speedBonus(0)).toBe(50);
    expect(speedBonus(4000)).toBe(25);
    expect(speedBonus(20000)).toBe(0);
  });
  it('ramps the multiplier every three in a row, capped at ×3', () => {
    expect([0, 1, 3, 4, 6, 7, 50].map(multiplier)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
  it('scores zero when wrong', () => {
    expect(pointsFor(false, 0, 0)).toBe(0);
    expect(pointsFor(true, 20000, 4)).toBe(200);
  });
});

describe('mastery', () => {
  it('records attempts and average correct time', () => {
    let m = record({}, 'A', true, 1000);
    m = record(m, 'A', true, 3000);
    m = record(m, 'A', false, 9000);
    expect(m.A).toEqual({ attempts: 3, correct: 2, avgMs: 2000 });
  });
  it('scores unseen letters 0 and needs several attempts to reach 1', () => {
    expect(masteryScore(undefined)).toBe(0);
    expect(masteryScore({ attempts: 1, correct: 1, avgMs: 1000 })).toBeCloseTo(0.2);
    expect(masteryScore({ attempts: 5, correct: 5, avgMs: 1000 })).toBe(1);
  });
  it('weights weak letters above strong ones', () => {
    expect(weightFor({ attempts: 5, correct: 1, avgMs: 6000 })).toBeGreaterThan(weightFor({ attempts: 5, correct: 5, avgMs: 1000 }));
    expect(weightFor(emptyStats())).toBe(2.5);
  });
  it('lists weakest letters first', () => {
    const strong = { attempts: 5, correct: 5, avgMs: 1000 };
    const m = Object.fromEntries('ABCDEFGHIJKLMNOPQRSTUVWXY'.split('').map((l) => [l, strong]));
    expect(weakestLetters(m, 1)).toEqual(['Z']);
  });
  it('persists per alphabet', () => {
    const s = memStore();
    saveMastery(s, 'nato', { A: { attempts: 1, correct: 1, avgMs: 500 } });
    expect(loadMastery(s, 'nato').A?.correct).toBe(1);
    expect(loadMastery(s, 'uk')).toEqual({});
  });
});

describe('question generation', () => {
  const base = { alphabet: 'nato' as const, count: 30, mastery: {} };

  it('letter→word has 4 unique choices including the answer', () => {
    for (const q of generateQuestions({ ...base, mode: 'letter-to-word' }, createRng(3))) {
      if (q.mode !== 'letter-to-word') throw new Error();
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(NATO.letters[q.letter]);
    }
  });

  it('never asks the same letter twice in a row', () => {
    const qs = generateQuestions({ ...base, mode: 'word-to-letter', count: 200 }, createRng(9));
    for (let i = 1; i < qs.length; i++) expect((qs[i] as { letter: string }).letter).not.toBe((qs[i - 1] as { letter: string }).letter);
  });

  it('respects a focus list', () => {
    const qs = generateQuestions({ ...base, mode: 'listen', focus: ['Q', 'X'] }, createRng(5));
    expect(new Set(qs.map((q) => (q as { letter: string }).letter))).toEqual(new Set(['Q', 'X']));
  });

  it('spell questions carry the phonetic answer', () => {
    const [q] = generateQuestions({ ...base, mode: 'spell', count: 1 }, createRng(1));
    if (q?.mode !== 'spell') throw new Error();
    expect(q.answer).toEqual(q.letters.map((l) => NATO.letters[l]));
  });
});

describe('engine', () => {
  const qs: Question[] = [
    { mode: 'word-to-letter', letter: 'K', word: 'Kilo', answer: 'K' },
    { mode: 'word-to-letter', letter: 'L', word: 'Lima', answer: 'L' },
  ];

  it('runs a full round', () => {
    let s = startQuiz({ mode: 'word-to-letter', alphabet: 'nato', questions: qs, now: 0 });
    expect((currentQuestion(s) as { letter: string }).letter).toBe('K');
    s = answer(s, 'k', 1000);
    expect(s.status).toBe('feedback');
    expect(s.last?.correct).toBe(true);
    expect(s.score).toBe(100 + speedBonus(1000));
    expect(answer(s, 'k', 1100)).toBe(s); // ignored while in feedback
    s = next(s, 2000);
    expect(s.status).toBe('asking');
    s = answer(s, 'x', 2500);
    expect(s.last).toMatchObject({ correct: false, points: 0, expected: 'L' });
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(1);
    s = next(s, 3000);
    expect(s.status).toBe('done');
    expect(accuracy(s)).toBe(0.5);
    expect(s.history.map((h) => h.letters[0])).toEqual(['K', 'L']);
  });

  it('skip counts as wrong', () => {
    const s = skip(startQuiz({ mode: 'word-to-letter', alphabet: 'nato', questions: qs, now: 0 }), 10);
    expect(s.last?.correct).toBe(false);
  });

  it('blitz ends when time runs out', () => {
    let s = startQuiz({ mode: 'word-to-letter', alphabet: 'nato', questions: qs, now: 0, timeLimitMs: 1000 });
    expect(timeLeft(s, 400)).toBe(600);
    expect(tick(s, 500).status).toBe('asking');
    s = tick(s, 1000);
    expect(s.status).toBe('done');
  });

  it('spell mode scores longer words higher', () => {
    const spell = (w: string): Question => ({ mode: 'spell', word: w, letters: w.split(''), answer: w.split('').map((l) => NATO.letters[l] as string) });
    const a = answer(startQuiz({ mode: 'spell', alphabet: 'nato', questions: [spell('CAB')], now: 0 }), 'Charlie Alfa Bravo', 3000);
    const b = answer(startQuiz({ mode: 'spell', alphabet: 'nato', questions: [spell('PIXEL')], now: 0 }), 'Papa India X-ray Echo Lima', 5000);
    expect(a.last?.correct).toBe(true);
    expect(b.score).toBeGreaterThan(a.score);
  });
});
