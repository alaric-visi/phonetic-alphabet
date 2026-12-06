import { buildLookup, type CharKind, type LookupOptions } from './alphabets';

/** One unit of converted output. Pure data — no HTML. */
export type Token =
  | { kind: 'char'; char: string; word: string; type: CharKind }
  | { kind: 'space' }
  | { kind: 'newline' }
  | { kind: 'other'; char: string };

/** Turn text into tokens. Returns an empty array for blank input. */
export function convertToPhonetic(text: string, opts: LookupOptions): Token[] {
  if (!text.trim()) return [];
  const lookup = buildLookup(opts);
  const tokens: Token[] = [];
  // for…of iterates by code point, so emoji and accented letters stay whole.
  for (const raw of text) {
    // Try the raw character first: 'ß'.toUpperCase() is 'SS', which would miss.
    const upper = raw.toUpperCase();
    const char = lookup.has(upper) ? upper : raw;
    const hit = lookup.get(char);
    if (hit) tokens.push({ kind: 'char', char, word: hit.word, type: hit.kind });
    else if (raw === '\n') tokens.push({ kind: 'newline' });
    else if (raw === '\r') continue;
    else if (/\s/.test(raw)) tokens.push({ kind: 'space' });
    else tokens.push({ kind: 'other', char: raw });
  }
  return tokens;
}

/** Split tokens into words (runs between spaces/newlines) for grouped display. */
export function groupWords(tokens: readonly Token[]): Token[][] {
  const words: Token[][] = [];
  let current: Token[] = [];
  for (const t of tokens) {
    if (t.kind === 'space' || t.kind === 'newline') {
      if (current.length) words.push(current);
      current = [];
    } else current.push(t);
  }
  if (current.length) words.push(current);
  return words;
}

/** Plain-text rendering for copying: one input word per line, e.g. "Hotel India". */
export function tokensToText(tokens: readonly Token[]): string {
  return groupWords(tokens)
    .map((w) => w.map((t) => (t.kind === 'char' ? t.word : t.kind === 'other' ? t.char : '')).join(' '))
    .join('\n');
}
