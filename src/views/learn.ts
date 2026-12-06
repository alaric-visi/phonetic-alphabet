import { ALPHABETS, AVIATION_DIGITS, DIGITS, LETTERS } from '../alphabets';
import { colorFor } from '../colors';
import { h, setChildren, type Unmount } from '../dom';
import { loadMastery, masteryScore } from '../quiz/mastery';
import { settings } from '../settings';
import { speak, speechSupported } from '../speech';
import { store } from '../storage';

/**
 * Pallo-style orb: a neon disc that splits into four smaller discs on
 * hover/focus and reveals the word. Clicking speaks the word.
 */
export function orb(char: string, word: string, opts: { small?: boolean; mastery?: number } = {}): HTMLElement {
  const canSpeak = speechSupported();
  const tag = canSpeak ? 'button' : 'div';
  // Accessible name comes from the visible text ("A Alfa"), plus a hidden hint.
  const el = h(tag as 'button', {
    class: `orb${opts.small ? ' orb-small' : ''}`,
    style: `--c:${colorFor(char)}`,
    ...(canSpeak ? { type: 'button' } : { tabindex: 0 }),
  },
    h('span', { class: 'orb-disc' }, h('span', { class: 'orb-char' }, char)),
    h('span', { class: 'orb-bits', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')),
    h('span', { class: 'orb-word' }, word),
    canSpeak ? h('span', { class: 'sr-only' }, ', press to hear it') : null,
  );
  if (opts.mastery !== undefined) {
    el.style.setProperty('--m', String(opts.mastery));
    el.classList.add('has-mastery');
  }
  if (canSpeak) el.addEventListener('click', () => void speak(word));
  return el;
}

export function mountLearn(root: HTMLElement): Unmount {
  const section = h('section', { class: 'panel learn', 'aria-labelledby': 'learnHeading' });
  root.append(section);

  function draw(): void {
    const s = settings.get();
    const set = ALPHABETS[s.alphabet];
    const digits = s.aviationDigits ? AVIATION_DIGITS : DIGITS;
    const mastery = loadMastery(store, s.alphabet);
    const seen = Object.keys(mastery).length > 0;

    setChildren(section, 
      h('h2', { id: 'learnHeading', class: 'section-title' }, set.title),
      h('p', { class: 'hint' },
        speechSupported() ? 'Hover or focus a circle to reveal its word, and press it to hear the word.' : 'Hover or focus a circle to reveal its word.',
        seen ? ' The ring around each circle shows how well you know it from the quiz.' : ''),
      h('div', { class: 'orb-grid' }, ...LETTERS.map((l) => orb(l, set.letters[l] as string, seen ? { mastery: masteryScore(mastery[l]) } : {}))),
      h('h3', { class: 'section-subtitle' }, s.aviationDigits ? 'Digits (aviation)' : 'Digits'),
      h('div', { class: 'orb-grid orb-grid-small' }, ...Object.entries(digits).map(([d, w]) => orb(d, w, { small: true }))),
      h('p', { class: 'cta-row' }, h('a', { class: 'pill pill-primary', href: '#/quiz' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🎮'), 'Test yourself')),
    );
  }

  draw();
  return settings.subscribe(draw);
}
