import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/silkscreen/latin-700.css';
import './styles.css';

import { ALPHABETS, type AlphabetId } from './alphabets';
import { registerSW } from 'virtual:pwa-register';
import { byId, h, toast, type Unmount } from './dom';
import { startMosaic } from './mosaic';
import { parseHash, type Route } from './router';
import { settings } from './settings';
import { setSpeechLang, stopSpeaking } from './speech';
import { applyTheme, listenForHostTheme, type Theme } from './theme';
import { mountConvert } from './views/convert';
import { mountLearn } from './views/learn';
import { mountQuiz } from './views/quiz';

const view = byId<HTMLElement>('view');
const mounts: Record<Route, (el: HTMLElement, params: URLSearchParams) => Unmount> = {
  convert: mountConvert,
  learn: mountLearn,
  quiz: mountQuiz,
};

/* ---------- global settings controls ---------- */
const picker = byId<HTMLSelectElement>('alphabetPicker');
for (const set of Object.values(ALPHABETS)) picker.append(h('option', { value: set.id }, set.name));
picker.addEventListener('change', () => settings.set({ alphabet: picker.value as AlphabetId }));

const aviation = byId<HTMLInputElement>('aviationDigits');
aviation.addEventListener('change', () => settings.set({ aviationDigits: aviation.checked }));

const THEME_CYCLE: readonly Theme[] = ['auto', 'dark', 'light'];
const THEME_LABEL: Record<Theme, [string, string]> = {
  auto: ['◐', 'Theme: match system'],
  dark: ['☾', 'Theme: dark'],
  light: ['☀', 'Theme: daylight'],
};
const themeBtn = byId<HTMLButtonElement>('themeBtn');
themeBtn.addEventListener('click', () => {
  const i = THEME_CYCLE.indexOf(settings.get().theme);
  settings.set({ theme: THEME_CYCLE[(i + 1) % THEME_CYCLE.length] as Theme });
});

function syncSettings(): void {
  const s = settings.get();
  picker.value = s.alphabet;
  aviation.checked = s.aviationDigits;
  setSpeechLang(ALPHABETS[s.alphabet].lang);
  applyTheme(s.theme);
  const [icon, label] = THEME_LABEL[s.theme];
  themeBtn.textContent = icon;
  themeBtn.setAttribute('aria-label', `${label}. Press to change.`);
  themeBtn.title = label;
}
settings.subscribe(syncSettings);
syncSettings();
listenForHostTheme((t) => settings.set({ theme: t }));

/* ---------- router ---------- */
let unmount: Unmount | null = null;
let currentRoute: Route | null = null;

function render(): void {
  const { route, params } = parseHash(location.hash);
  // Same route with only query changes (e.g. share link) — let the view handle it.
  if (route === currentRoute && !params.has('t')) return;
  stopSpeaking();
  unmount?.();
  view.replaceChildren();
  currentRoute = route;
  unmount = mounts[route](view, params);
  document.querySelectorAll<HTMLAnchorElement>('.tab').forEach((t) => {
    if (t.dataset.route === route) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  document.title = `${route[0]?.toUpperCase()}${route.slice(1)} · Phonetic Alphabet`;
}

window.addEventListener('hashchange', render);
render();
startMosaic(byId<HTMLCanvasElement>('mosaic'));

/* ---------- offline support ---------- */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onOfflineReady: () => toast('Ready to work offline'),
  });
}
