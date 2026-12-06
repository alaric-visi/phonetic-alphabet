/** Lenient answer matching: case, spacing, hyphens and common variant spellings. */

const ALIASES: Readonly<Record<string, readonly string[]>> = {
  alfa: ['alpha'],
  juliett: ['juliet', 'juliette'],
  xray: ['exray'],
  whiskey: ['whisky'],
};

/** Lower-case, strip accents and anything that isn't a–z ("Düsseldorf" → "dusseldorf"). */
export function normalise(s: string): string {
  return s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z]/g, '');
}

/** German-style transliteration ("Düsseldorf" → "duesseldorf", "Köln" → "koeln"). */
function transliterate(s: string): string {
  return normalise(s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'));
}

export function wordMatches(input: string, expected: string): boolean {
  const a = normalise(input);
  if (!a) return false;
  const b = normalise(expected);
  return a === b || a === transliterate(expected) || (ALIASES[b]?.includes(a) ?? false);
}

/** Split a typed phrase into words. */
export function splitWords(input: string): string[] {
  return input.split(/[\s,]+/).filter(Boolean);
}

/** Per-word correctness for "spell it" mode; length = expected.length. */
export function spellProgress(input: string, expected: readonly string[]): boolean[] {
  const words = splitWords(input);
  return expected.map((exp, i) => wordMatches(words[i] ?? '', exp));
}
