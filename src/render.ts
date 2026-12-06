import { colorFor } from './colors';
import type { Token } from './convert';
import { groupWords } from './convert';
import { h } from './dom';

export const EMPTY_MESSAGE = 'Type something above to see it spelled out';

/** A single letter tile: big neon glyph + spoken word. */
export function tile(char: string, word: string, extraClass = ''): HTMLElement {
  return h(
    'span',
    { class: `tile ${extraClass}`.trim(), style: `--c:${colorFor(char)}` },
    h('span', { class: 'tile-glyph', 'aria-hidden': 'true' }, char),
    h('span', { class: 'tile-word' }, word),
  );
}

/**
 * Render tokens as rows of tiles, one row per input word.
 * Each `.tile` gets data-i = its index among spoken tiles (for speech highlight).
 */
export function renderOutput(container: HTMLElement, tokens: readonly Token[]): HTMLElement[] {
  if (tokens.length === 0) {
    container.replaceChildren(h('p', { class: 'empty-state' }, EMPTY_MESSAGE));
    return [];
  }
  const spoken: HTMLElement[] = [];
  const frag = document.createDocumentFragment();
  let n = 0;
  for (const word of groupWords(tokens)) {
    const row = h('div', { class: 'word-row', role: 'group' });
    for (const t of word) {
      let el: HTMLElement;
      if (t.kind === 'char') {
        el = tile(t.char, t.word, t.type === 'punct' ? 'tile-punct' : '');
        el.setAttribute('aria-label', `${t.char}: ${t.word}`);
        el.dataset.i = String(spoken.length);
        spoken.push(el);
      } else if (t.kind === 'other') {
        el = h('span', { class: 'tile tile-unknown' }, h('span', { class: 'tile-glyph' }, t.char), h('span', { class: 'tile-word' }, '—'));
      } else continue;
      el.style.setProperty('--d', `${Math.min(n++, 40) * 18}ms`);
      row.append(el);
    }
    frag.append(row);
  }
  container.replaceChildren(frag);
  return spoken;
}
