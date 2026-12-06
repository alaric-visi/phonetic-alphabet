import { convertToPhonetic, tokensToText, type Token } from '../convert';
import { h, toast, type Unmount } from '../dom';
import { downloadBlob, imageFilename, renderImage } from '../exportImage';
import { renderOutput } from '../render';
import { buildHash } from '../router';
import { settings } from '../settings';
import { speakSequence, speechSupported, stopSpeaking } from '../speech';
import { store } from '../storage';

const DRAFT_KEY = 'phonetic.draft';
const RATE_KEY = 'phonetic.rate';

export function mountConvert(root: HTMLElement, params: URLSearchParams): Unmount {
  const shared = params.get('t');
  const textarea = h('textarea', {
    id: 'textInput',
    rows: 3,
    placeholder: 'Type a callsign, word, or code…',
    autocomplete: 'off',
    spellcheck: 'false',
    'aria-describedby': 'shortcutHint',
  });
  textarea.value = shared ?? store.get(DRAFT_KEY) ?? '';

  const speakBtn = h('button', { type: 'button', class: 'pill pill-primary', 'aria-pressed': 'false' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🔊'), h('span', { class: 'pill-label' }, 'Speak'));
  const copyBtn = h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '📋'), 'Copy');
  const shareBtn = h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🔗'), 'Share link');
  const imageBtn = h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🖼'), 'Save image');
  const clearBtn = h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '✖'), 'Clear');
  const rate = h('select', { class: 'rate', 'aria-label': 'Speaking speed' },
    h('option', { value: '0.7' }, 'Slow'),
    h('option', { value: '1' }, 'Normal'),
    h('option', { value: '1.3' }, 'Fast'),
  );
  rate.value = store.get(RATE_KEY) ?? '1';

  if (!speechSupported()) {
    speakBtn.disabled = true;
    rate.disabled = true;
    speakBtn.title = 'Speech is not supported in this browser';
  }

  const output = h('div', { id: 'output', class: 'output', 'aria-live': 'polite' });
  const count = h('span', { class: 'count' });

  root.append(
    h('section', { class: 'panel convert', 'aria-labelledby': 'convertHeading' },
      h('h2', { id: 'convertHeading', class: 'sr-only' }, 'Convert text'),
      h('label', { for: 'textInput', class: 'field-label' }, 'Your text'),
      textarea,
      h('div', { class: 'toolbar' }, speakBtn, rate, copyBtn, shareBtn, imageBtn, clearBtn, count),
      h('p', { id: 'shortcutHint', class: 'hint' },
        h('kbd', {}, 'Ctrl'), '+', h('kbd', {}, 'Enter'), ' speak · ',
        h('kbd', {}, 'Ctrl'), '+', h('kbd', {}, 'Shift'), '+', h('kbd', {}, 'C'), ' copy · ',
        h('kbd', {}, 'Esc'), ' clear'),
    ),
    h('section', { class: 'panel', 'aria-label': 'Phonetic output' }, output),
  );

  let tokens: Token[] = [];
  let spokenTiles: HTMLElement[] = [];
  let speaking = false;

  function update(): void {
    stopSpeakingUi();
    tokens = convertToPhonetic(textarea.value, settings.get());
    spokenTiles = renderOutput(output, tokens);
    const n = spokenTiles.length;
    count.textContent = n ? `${n} character${n === 1 ? '' : 's'}` : '';
    store.set(DRAFT_KEY, textarea.value);
    for (const b of [copyBtn, shareBtn, imageBtn]) b.disabled = n === 0;
    clearBtn.disabled = !textarea.value;
    if (speechSupported()) speakBtn.disabled = n === 0;
  }

  function stopSpeakingUi(): void {
    if (!speaking) return;
    speaking = false;
    stopSpeaking();
    speakBtn.setAttribute('aria-pressed', 'false');
    speakBtn.querySelector('.pill-label')!.textContent = 'Speak';
    spokenTiles.forEach((t) => t.classList.remove('is-speaking'));
  }

  async function toggleSpeak(): Promise<void> {
    if (speaking) return stopSpeakingUi();
    if (!spokenTiles.length) return;
    speaking = true;
    speakBtn.setAttribute('aria-pressed', 'true');
    speakBtn.querySelector('.pill-label')!.textContent = 'Stop';
    const words = tokens.flatMap((t) => (t.kind === 'char' ? [t.word] : []));
    await speakSequence(
      words,
      (i) => {
        spokenTiles.forEach((t, j) => t.classList.toggle('is-speaking', i === j));
        spokenTiles[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      },
      Number(rate.value),
    );
    if (speaking) stopSpeakingUi();
  }

  async function copy(): Promise<void> {
    const text = tokensToText(tokens);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard');
    } catch {
      toast('Copy failed — select the text and copy manually');
    }
  }

  async function share(): Promise<void> {
    const url = `${location.origin}${location.pathname}${buildHash('convert', { t: textarea.value })}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
    } catch {
      window.prompt('Copy this link:', url);
    }
  }

  async function saveImage(): Promise<void> {
    if (!tokens.length) return;
    try {
      const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      const blob = await renderImage(tokens, textarea.value, theme);
      downloadBlob(blob, imageFilename(textarea.value));
      toast('Image saved');
    } catch {
      toast('Could not create the image');
    }
  }

  function clear(): void {
    textarea.value = '';
    update();
    textarea.focus();
  }

  function onKey(e: KeyboardEvent): void {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'Enter') {
      e.preventDefault();
      void toggleSpeak();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      void copy();
    } else if (e.key === 'Escape' && document.activeElement === textarea) {
      e.preventDefault();
      clear();
    }
  }

  textarea.addEventListener('input', update);
  speakBtn.addEventListener('click', () => void toggleSpeak());
  copyBtn.addEventListener('click', () => void copy());
  shareBtn.addEventListener('click', () => void share());
  imageBtn.addEventListener('click', () => void saveImage());
  clearBtn.addEventListener('click', clear);
  rate.addEventListener('change', () => store.set(RATE_KEY, rate.value));
  document.addEventListener('keydown', onKey);
  const unsub = settings.subscribe(update);

  // Drop the shared text from the URL so reloads don't overwrite later edits.
  if (shared !== null) history.replaceState(null, '', buildHash('convert'));

  update();
  textarea.focus();

  return () => {
    stopSpeakingUi();
    document.removeEventListener('keydown', onKey);
    unsub();
  };
}
