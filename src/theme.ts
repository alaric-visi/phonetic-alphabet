/**
 * Theme handling: 'auto' follows the OS, 'dark'/'light' are explicit.
 * The resolved theme is written to <html data-theme="dark|light">, which the CSS keys off.
 *
 * Host-site hooks (for embedding on a site with its own Dark/Light toggle):
 *   • URL:         index.html?theme=light   (e.g. as an iframe src)
 *   • postMessage: iframe.contentWindow.postMessage({ type: 'phonetic:theme', theme: 'light' }, '*')
 */
export type Theme = 'auto' | 'dark' | 'light';
export const THEMES: readonly Theme[] = ['auto', 'dark', 'light'];

export const isTheme = (v: unknown): v is Theme => typeof v === 'string' && (THEMES as readonly string[]).includes(v);

const media = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-color-scheme: light)')
  : null;

let preference: Theme = 'auto';

export function resolveTheme(t: Theme, systemPrefersLight: boolean): 'dark' | 'light' {
  if (t === 'auto') return systemPrefersLight ? 'light' : 'dark';
  return t;
}

export function applyTheme(t: Theme): void {
  preference = t;
  const resolved = resolveTheme(t, media?.matches ?? false);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePref = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#f3f3f5' : '#000000');
}

media?.addEventListener('change', () => {
  if (preference === 'auto') applyTheme('auto');
});

/** Calls onTheme when the host page asks for a theme (URL param or postMessage). */
export function listenForHostTheme(onTheme: (t: Theme) => void): void {
  const fromUrl = new URLSearchParams(window.location.search).get('theme');
  if (isTheme(fromUrl)) onTheme(fromUrl);
  window.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: unknown; theme?: unknown } | null;
    if (data && data.type === 'phonetic:theme' && isTheme(data.theme)) onTheme(data.theme);
  });
}
