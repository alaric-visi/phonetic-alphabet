import { ALPHABETS, LETTERS, type AlphabetId } from '../alphabets';
import { weightFor, type Mastery } from './mastery';
import { pick, shuffle, weightedPick, type Rng } from './rng';

export type QuizMode = 'letter-to-word' | 'word-to-letter' | 'spell' | 'listen';

export const MODES: readonly { id: QuizMode; name: string; blurb: string; emoji: string }[] = [
  { id: 'letter-to-word', name: 'Letter → Word', blurb: 'See a letter, pick its word', emoji: '🔤' },
  { id: 'word-to-letter', name: 'Word → Letter', blurb: 'See a word, press its letter', emoji: '⌨️' },
  { id: 'spell', name: 'Spell it', blurb: 'Spell a word out in full', emoji: '🧩' },
  { id: 'listen', name: 'Listen', blurb: 'Hear a word, press its letter', emoji: '🎧' },
];

export type Question =
  | { mode: 'letter-to-word'; letter: string; answer: string; choices: string[] }
  | { mode: 'word-to-letter' | 'listen'; letter: string; word: string; answer: string }
  | { mode: 'spell'; word: string; letters: string[]; answer: string[] };

/** Short, unambiguous words for "spell it" (no repeated-letter edge cases matter). */
export const SPELL_WORDS: readonly string[] = [
  'CAB', 'FOX', 'JAM', 'KEY', 'MIX', 'QUIZ', 'ZAP', 'WAVE', 'JUMP', 'VEX',
  'GLOW', 'NEON', 'PIXEL', 'RADIO', 'ECHO', 'BLINK', 'HYPE', 'DUSK', 'YAWN', 'TOWER',
];

export interface GenerateOptions {
  mode: QuizMode;
  alphabet: AlphabetId;
  count: number;
  mastery: Mastery;
  /** Restrict to these letters (e.g. "practise weak letters"). */
  focus?: readonly string[];
}

export function generateQuestions(opts: GenerateOptions, rng: Rng): Question[] {
  const words = ALPHABETS[opts.alphabet].letters;
  const pool = opts.focus && opts.focus.length > 0 ? opts.focus : LETTERS;
  const out: Question[] = [];
  let previous = '';

  for (let i = 0; i < opts.count; i++) {
    if (opts.mode === 'spell') {
      let w = pick(rng, SPELL_WORDS);
      if (w === previous) w = pick(rng, SPELL_WORDS);
      previous = w;
      const letters = w.split('');
      out.push({ mode: 'spell', word: w, letters, answer: letters.map((l) => words[l] as string) });
      continue;
    }

    const candidates = pool.length > 1 ? pool.filter((l) => l !== previous) : pool;
    const letter = weightedPick(rng, candidates, (l) => weightFor(opts.mastery[l]));
    previous = letter;
    const word = words[letter] as string;

    if (opts.mode === 'letter-to-word') {
      const distractors = shuffle(rng, LETTERS.filter((l) => l !== letter)).slice(0, 3).map((l) => words[l] as string);
      out.push({ mode: 'letter-to-word', letter, answer: word, choices: shuffle(rng, [word, ...distractors]) });
    } else {
      out.push({ mode: opts.mode, letter, word, answer: letter });
    }
  }
  return out;
}
