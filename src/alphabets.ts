/** Character → spoken word lookup. Keys are upper-case single characters. */
export type WordMap = Readonly<Record<string, string>>;

export interface AlphabetSet {
  id: AlphabetId;
  name: string;
  /** Long name shown in headings. */
  title: string;
  /** BCP-47 language used to pick a speech voice. */
  lang: string;
  letters: WordMap;
  /** Extra characters beyond A–Z (e.g. German umlauts). Not quizzed. */
  extras?: WordMap;
}

export type AlphabetId = 'nato' | 'uk' | 'ablebaker' | 'din';

/** Official ICAO / NATO spelling alphabet (note: Alfa, Juliett). */
export const NATO: AlphabetSet = {
  id: 'nato',
  name: 'NATO',
  title: 'NATO / ICAO phonetic alphabet',
  lang: 'en-GB',
  letters: {
    A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot',
    G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima',
    M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo',
    S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray',
    Y: 'Yankee', Z: 'Zulu',
  },
};

/**
 * The British-flavoured set from the original page. Words that were already
 * NATO in the original are kept; Juliette is normalised to Juliett.
 */
export const UK_CLASSIC: AlphabetSet = {
  id: 'uk',
  name: 'UK classic',
  title: 'UK classic phonetic alphabet',
  lang: 'en-GB',
  letters: {
    A: 'Apple', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Freddie',
    G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'London',
    M: 'Monkey', N: 'November', O: 'Orange', P: 'Papa', Q: 'Queen', R: 'Robert',
    S: 'Sugar', T: 'Tommy', U: 'Uncle', V: 'Victor', W: 'Whiskey', X: 'X-ray',
    Y: 'Yellow', Z: 'Zulu',
  },
};

/** 1943 US–UK Combined Communications Board alphabet, used until 1956. */
export const ABLE_BAKER: AlphabetSet = {
  id: 'ablebaker',
  name: 'Able Baker (1943)',
  title: 'Able Baker alphabet (US–UK, 1943–1956)',
  lang: 'en-GB',
  letters: {
    A: 'Able', B: 'Baker', C: 'Charlie', D: 'Dog', E: 'Easy', F: 'Fox',
    G: 'George', H: 'How', I: 'Item', J: 'Jig', K: 'King', L: 'Love',
    M: 'Mike', N: 'Nan', O: 'Oboe', P: 'Peter', Q: 'Queen', R: 'Roger',
    S: 'Sugar', T: 'Tare', U: 'Uncle', V: 'Victor', W: 'William', X: 'X-ray',
    Y: 'Yoke', Z: 'Zebra',
  },
};

/** German spelling table, DIN 5009:2022 (city names). */
export const DIN_5009: AlphabetSet = {
  id: 'din',
  name: 'German (DIN 5009)',
  title: 'German spelling alphabet (DIN 5009:2022)',
  lang: 'de-DE',
  letters: {
    A: 'Aachen', B: 'Berlin', C: 'Chemnitz', D: 'Düsseldorf', E: 'Essen', F: 'Frankfurt',
    G: 'Goslar', H: 'Hamburg', I: 'Ingelheim', J: 'Jena', K: 'Köln', L: 'Leipzig',
    M: 'München', N: 'Nürnberg', O: 'Offenbach', P: 'Potsdam', Q: 'Quickborn', R: 'Rostock',
    S: 'Salzwedel', T: 'Tübingen', U: 'Unna', V: 'Völklingen', W: 'Wuppertal', X: 'Xanten',
    Y: 'Ypsilon', Z: 'Zwickau',
  },
  extras: { 'Ä': 'Umlaut Aachen', 'Ö': 'Umlaut Offenbach', 'Ü': 'Umlaut Unna', 'ß': 'Eszett', 'ẞ': 'Eszett' },
};

export const ALPHABETS: Readonly<Record<AlphabetId, AlphabetSet>> = {
  nato: NATO,
  uk: UK_CLASSIC,
  ablebaker: ABLE_BAKER,
  din: DIN_5009,
};

export const DIGITS: WordMap = {
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
  '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
};

/** ICAO radiotelephony pronunciation of digits. */
export const AVIATION_DIGITS: WordMap = {
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Tree', '4': 'Fower',
  '5': 'Fife', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Niner',
};

/** Names for common punctuation, mostly for reading out emails and URLs. */
export const PUNCTUATION: WordMap = {
  '@': 'At', '.': 'Dot', ',': 'Comma', '-': 'Dash', '_': 'Underscore',
  '/': 'Slash', '\\': 'Backslash', ':': 'Colon', ';': 'Semicolon',
  '!': 'Exclamation mark', '?': 'Question mark', '#': 'Hash', '&': 'Ampersand',
  '+': 'Plus', '=': 'Equals', '*': 'Star', '%': 'Percent', '$': 'Dollar',
  '£': 'Pound', '€': 'Euro', "'": 'Apostrophe', '"': 'Quote',
  '(': 'Open bracket', ')': 'Close bracket', '~': 'Tilde',
};

export interface LookupOptions {
  alphabet: AlphabetId;
  aviationDigits: boolean;
}

export const DEFAULT_OPTIONS: LookupOptions = { alphabet: 'nato', aviationDigits: false };

export type CharKind = 'letter' | 'digit' | 'punct';

/** Combined lookup table for the chosen options. */
export function buildLookup(opts: LookupOptions): ReadonlyMap<string, { word: string; kind: CharKind }> {
  const map = new Map<string, { word: string; kind: CharKind }>();
  const set = ALPHABETS[opts.alphabet];
  for (const [c, w] of Object.entries(set.letters)) map.set(c, { word: w, kind: 'letter' });
  for (const [c, w] of Object.entries(set.extras ?? {})) map.set(c, { word: w, kind: 'letter' });
  for (const [c, w] of Object.entries(opts.aviationDigits ? AVIATION_DIGITS : DIGITS)) map.set(c, { word: w, kind: 'digit' });
  for (const [c, w] of Object.entries(PUNCTUATION)) map.set(c, { word: w, kind: 'punct' });
  return map;
}

export const LETTERS: readonly string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
