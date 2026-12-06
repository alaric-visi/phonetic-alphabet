/**
 * Letter palette. CSS uses var(--n0)…var(--n8) so the theme can swap
 * colours without re-rendering; the hex arrays are for canvas drawing.
 * Dark: each ≥ 5:1 on #000. Light: each ≥ 4.5:1 on #f3f3f5 and #fff.
 */
export const NEONS = ['#ff2bd6', '#9dff1f', '#1fe7ff', '#ffe11f', '#ff8a1f', '#a47bff', '#ff4d4d', '#1fff8a', '#4d9fff'] as const;
export const DAYLIGHT = ['#b8009a', '#3f7a00', '#00788c', '#856a00', '#b24a00', '#6a3fd8', '#c4161c', '#007a45', '#1d5fd0'] as const;

/** Stable palette index per character: A → 0 (magenta), B → 1 (lime), … */
export function colorIndex(char: string): number {
  const c = char.toUpperCase();
  let index: number;
  if (c.length === 1 && c >= 'A' && c <= 'Z') index = c.charCodeAt(0) - 65;
  else if (c.length === 1 && c >= '0' && c <= '9') index = c.charCodeAt(0) - 48 + 3;
  else index = [...c].reduce((sum, ch) => sum + (ch.codePointAt(0) ?? 0), 0);
  return index % NEONS.length;
}

/** CSS colour for a character (follows the active theme). */
export function colorFor(char: string): string {
  return `var(--n${colorIndex(char)})`;
}

/** Concrete hex colour for canvas drawing. */
export function hexFor(char: string, theme: 'dark' | 'light'): string {
  return (theme === 'light' ? DAYLIGHT : NEONS)[colorIndex(char)] as string;
}
