import { ABLE_BAKER, DIN_5009 } from '../src/alphabets';
import { convertToPhonetic } from '../src/convert';
import { IMG, imageFilename, layoutTiles } from '../src/exportImage';
import { dateKey, dayNumber, generateDaily, hashSeed, shareText } from '../src/quiz/daily';
import { wordMatches } from '../src/quiz/matching';
import { sanitizeSettings } from '../src/settings';
import { isTheme, resolveTheme } from '../src/theme';

describe('extra alphabets', () => {
  it('Able Baker matches the 1943 CCB list', () => {
    expect(Object.values(ABLE_BAKER.letters).join(' ')).toBe(
      'Able Baker Charlie Dog Easy Fox George How Item Jig King Love Mike Nan Oboe Peter ' +
      'Queen Roger Sugar Tare Uncle Victor William X-ray Yoke Zebra',
    );
  });

  it('German DIN 5009 handles umlauts and ß', () => {
    const t = convertToPhonetic('Köß', { alphabet: 'din', aviationDigits: false });
    expect(t.map((x) => (x.kind === 'char' ? x.word : '?'))).toEqual(['Köln', 'Umlaut Offenbach', 'Eszett']);
    expect(DIN_5009.lang).toBe('de-DE');
  });

  it('accepts German answers with or without umlauts', () => {
    expect(wordMatches('Düsseldorf', 'Düsseldorf')).toBe(true);
    expect(wordMatches('Duesseldorf', 'Düsseldorf')).toBe(true);
    expect(wordMatches('dusseldorf', 'Düsseldorf')).toBe(true);
    expect(wordMatches('koeln', 'Köln')).toBe(true);
  });
});

describe('settings & theme', () => {
  it('sanitises unknown values', () => {
    expect(sanitizeSettings({ alphabet: 'klingon' as never, theme: 'neon' as never })).toEqual({
      alphabet: 'nato', aviationDigits: false, theme: 'auto',
    });
    expect(sanitizeSettings({ alphabet: 'din', theme: 'light' }).alphabet).toBe('din');
  });

  it('resolves auto from the system preference', () => {
    expect(resolveTheme('auto', true)).toBe('light');
    expect(resolveTheme('auto', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(isTheme('light')).toBe(true);
    expect(isTheme('sepia')).toBe(false);
  });
});

describe('daily challenge', () => {
  it('formats dates and numbers days from 1 Dec 2026', () => {
    expect(dateKey(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06');
    expect(dayNumber('2026-12-01')).toBe(1);
    expect(dayNumber('2026-12-06')).toBe(6);
    expect(dayNumber('2027-01-01')).toBe(32);
  });

  it('is the same for everyone on a day, different across days and alphabets', () => {
    const a = generateDaily('2026-12-06', 'nato');
    expect(generateDaily('2026-12-06', 'nato')).toEqual(a);
    expect(generateDaily('2026-12-07', 'nato')).not.toEqual(a);
    expect(hashSeed('x')).not.toBe(hashSeed('y'));
  });

  it('mixes 4 + 4 + 2 questions', () => {
    const modes = generateDaily('2026-12-06', 'uk').map((q) => q.mode);
    expect(modes).toHaveLength(10);
    expect(modes.filter((m) => m === 'letter-to-word')).toHaveLength(4);
    expect(modes.filter((m) => m === 'word-to-letter')).toHaveLength(4);
    expect(modes.filter((m) => m === 'spell')).toHaveLength(2);
  });

  it('builds a shareable emoji result', () => {
    expect(shareText('2026-12-06', 'nato', { score: 1234, grid: [true, false, true] })).toBe(
      'Phonetic Daily #6 · NATO\n🟩🟥🟩\n2/3 · 1,234 pts',
    );
  });
});

describe('image export layout', () => {
  const measure = (s: string) => s.length * 10;

  it('starts each input word on a new line', () => {
    const { tiles } = layoutTiles(convertToPhonetic('ab c', { alphabet: 'nato', aviationDigits: false }), measure);
    expect(tiles.map((t) => t.char)).toEqual(['A', 'B', 'C']);
    expect(tiles[0]?.y).toBe(tiles[1]?.y);
    expect(tiles[2]?.y).toBeGreaterThan(tiles[1]?.y ?? 0);
  });

  it('wraps long words within the max width', () => {
    const layout = layoutTiles(convertToPhonetic('abcdefghijklmnop', { alphabet: 'nato', aviationDigits: false }), measure);
    expect(layout.width).toBeLessThanOrEqual(IMG.maxWidth);
    for (const t of layout.tiles) expect(t.x + t.w).toBeLessThanOrEqual(IMG.maxWidth - IMG.pad);
    expect(new Set(layout.tiles.map((t) => t.y)).size).toBeGreaterThan(1);
  });

  it('makes a safe filename', () => {
    expect(imageFilename('Mike@Example.com / ref #42')).toBe('phonetic-mike-example-com-ref-42.png');
    expect(imageFilename('!!!')).toBe('phonetic-text.png');
  });
});
