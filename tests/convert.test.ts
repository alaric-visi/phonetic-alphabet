import { ALPHABETS, buildLookup, LETTERS, NATO, PUNCTUATION, UK_CLASSIC } from '../src/alphabets';
import { colorFor, DAYLIGHT, hexFor, NEONS } from '../src/colors';
import { convertToPhonetic, groupWords, tokensToText } from '../src/convert';
import { renderOutput } from '../src/render';
import { buildHash, parseHash } from '../src/router';

const nato = { alphabet: 'nato', aviationDigits: false } as const;
const uk = { alphabet: 'uk', aviationDigits: false } as const;

describe('alphabets', () => {
  it('NATO matches the official ICAO spellings', () => {
    expect(Object.values(NATO.letters).join(' ')).toBe(
      'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike ' +
      'November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu',
    );
  });

  it('every set covers A–Z exactly', () => {
    for (const set of Object.values(ALPHABETS)) expect(Object.keys(set.letters)).toEqual(LETTERS);
  });

  it('UK classic keeps the original British words', () => {
    expect(UK_CLASSIC.letters.A).toBe('Apple');
    expect(UK_CLASSIC.letters.L).toBe('London');
    expect(UK_CLASSIC.letters.J).toBe('Juliett');
  });

  it('aviation digits switch 3/4/5/9', () => {
    const avi = buildLookup({ alphabet: 'nato', aviationDigits: true });
    expect(['3', '4', '5', '9'].map((d) => avi.get(d)?.word)).toEqual(['Tree', 'Fower', 'Fife', 'Niner']);
  });

  it('names every punctuation mark', () => {
    const lookup = buildLookup(nato);
    for (const [ch, word] of Object.entries(PUNCTUATION)) expect(lookup.get(ch)).toEqual({ word, kind: 'punct' });
  });
});

describe('convertToPhonetic', () => {
  it('returns no tokens for blank input', () => {
    expect(convertToPhonetic('', nato)).toEqual([]);
    expect(convertToPhonetic('   \n ', nato)).toEqual([]);
  });

  it('maps letters case-insensitively, digits and punctuation', () => {
    expect(convertToPhonetic('aB1@', nato)).toEqual([
      { kind: 'char', char: 'A', word: 'Alfa', type: 'letter' },
      { kind: 'char', char: 'B', word: 'Bravo', type: 'letter' },
      { kind: 'char', char: '1', word: 'One', type: 'digit' },
      { kind: 'char', char: '@', word: 'At', type: 'punct' },
    ]);
  });

  it('uses the selected alphabet', () => {
    expect(convertToPhonetic('a', uk)[0]).toMatchObject({ word: 'Apple' });
  });

  it('handles spaces, CRLF and unknown characters', () => {
    expect(convertToPhonetic('a b\r\né', nato).map((t) => t.kind)).toEqual(['char', 'space', 'char', 'newline', 'other']);
  });

  it('groups by word and exports plain text', () => {
    const t = convertToPhonetic('Hi 2\nme@x.io', nato);
    expect(groupWords(t)).toHaveLength(3);
    expect(tokensToText(t)).toBe('Hotel India\nTwo\nMike Echo At X-ray Dot India Oscar');
  });
});

describe('rendering', () => {
  it('shows the empty state for no tokens', () => {
    const div = document.createElement('div');
    renderOutput(div, []);
    expect(div.querySelector('.empty-state')).not.toBeNull();
  });

  it('never interprets user input as HTML', () => {
    const div = document.createElement('div');
    renderOutput(div, convertToPhonetic('<img src=x onerror=alert(1)>', nato));
    expect(div.querySelector('img')).toBeNull();
    expect(div.textContent).toContain('<');
  });

  it('returns spoken tiles in order with one row per word', () => {
    const div = document.createElement('div');
    const tiles = renderOutput(div, convertToPhonetic('ab c', nato));
    expect(tiles.map((t) => t.dataset.i)).toEqual(['0', '1', '2']);
    expect(div.querySelectorAll('.word-row')).toHaveLength(2);
  });
});

describe('colours and routing', () => {
  it('gives each letter a stable colour slot that follows the theme', () => {
    expect(colorFor('a')).toBe('var(--n0)');
    expect(colorFor('B')).toBe('var(--n1)');
    expect(colorFor('J')).toBe('var(--n0)');
    expect(hexFor('A', 'dark')).toBe(NEONS[0]);
    expect(hexFor('A', 'light')).toBe(DAYLIGHT[0]);
  });

  it('parses and builds hashes', () => {
    expect(parseHash('#/quiz').route).toBe('quiz');
    expect(parseHash('').route).toBe('convert');
    expect(parseHash('#/nope').route).toBe('convert');
    const h = buildHash('convert', { t: 'a b&c' });
    expect(parseHash(h).params.get('t')).toBe('a b&c');
  });
});
