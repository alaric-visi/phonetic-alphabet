import { ALPHABETS, LETTERS } from '../alphabets';
import { colorFor, NEONS } from '../colors';
import { h, reducedMotion, setChildren, toast, type Unmount } from '../dom';
import { dateKey, dayNumber, generateDaily, loadDaily, saveDaily, shareText, type DailyResult } from '../quiz/daily';
import {
  accuracy, answer, currentQuestion, next, skip, startQuiz, tick, timeLeft, type QuizState,
} from '../quiz/engine';
import { spellProgress } from '../quiz/matching';
import { loadMastery, masteryScore, record, saveMastery, weakestLetters, type Mastery } from '../quiz/mastery';
import { generateQuestions, MODES, type Question, type QuizMode } from '../quiz/questions';
import { createRng } from '../quiz/rng';
import { settings } from '../settings';
import { speak, speechSupported, stopSpeaking } from '../speech';
import { store } from '../storage';
import { orb } from './learn';

const ROUND_LENGTH = 10;
const BLITZ_MS = 60_000;
const CORRECT_PAUSE = 750;
const WRONG_PAUSE = 1900;

type Phase = 'setup' | 'play' | 'results';

interface Config {
  mode: QuizMode;
  blitz: boolean;
  focus: string[] | null;
  daily: boolean;
}

const bestKey = (c: Config) =>
  `phonetic.best.${settings.get().alphabet}.${c.mode}.${c.blitz ? 'blitz' : 'round'}`;

function announce(msg: string): void {
  const el = document.getElementById('announcer');
  if (el) {
    el.textContent = '';
    window.setTimeout(() => (el.textContent = msg), 30);
  }
}

export function mountQuiz(root: HTMLElement): Unmount {
  const section = h('section', { class: 'panel quiz', 'aria-labelledby': 'quizHeading' });
  root.append(section);

  let phase: Phase = 'setup';
  const savedMode = store.get('phonetic.quizMode') as QuizMode | null;
  const config: Config = {
    mode: MODES.some((m) => m.id === savedMode) ? (savedMode as QuizMode) : 'letter-to-word',
    blitz: store.get('phonetic.quizBlitz') === '1',
    focus: null,
    daily: false,
  };
  let state: QuizState | null = null;
  let mastery: Mastery = loadMastery(store, settings.get().alphabet);
  let advanceTimer = 0;
  let tickTimer = 0;
  let newBest = false;

  const now = () => performance.now();

  /* ---------------- setup ---------------- */
  function renderSetup(): void {
    phase = 'setup';
    mastery = loadMastery(store, settings.get().alphabet);
    const seen = Object.keys(mastery).length > 0;
    const best = Number(store.get(bestKey(config)) ?? 0);

    const modeCards = MODES.map((m) => {
      const disabled = m.id === 'listen' && !speechSupported();
      const card = h('button', {
        type: 'button',
        class: 'mode-card',
        role: 'radio',
        'aria-checked': String(config.mode === m.id),
        disabled,
        title: disabled ? 'Needs speech support in your browser' : undefined,
      },
        h('span', { class: 'mode-emoji', 'aria-hidden': 'true' }, m.emoji),
        h('span', { class: 'mode-name' }, m.name),
        h('span', { class: 'mode-blurb' }, m.blurb),
      );
      card.addEventListener('click', () => {
        config.mode = m.id;
        store.set('phonetic.quizMode', m.id);
        renderSetup();
        section.querySelector<HTMLButtonElement>('.mode-card[aria-checked="true"]')?.focus();
      });
      return card;
    });

    const lengthBtns = ([false, true] as const).map((blitz) => {
      const b = h('button', { type: 'button', class: 'seg', role: 'radio', 'aria-checked': String(config.blitz === blitz) },
        blitz ? '⏱ 60s Blitz' : `${ROUND_LENGTH} questions`);
      b.addEventListener('click', () => {
        config.blitz = blitz;
        store.set('phonetic.quizBlitz', blitz ? '1' : '0');
        renderSetup();
      });
      return b;
    });

    const start = h('button', { type: 'button', class: 'pill pill-primary pill-big' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '▶'), 'Start');
    start.addEventListener('click', () => begin(null));

    const weak = seen && config.mode !== 'spell'
      ? h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🎯'), 'Practise weak letters')
      : null;
    weak?.addEventListener('click', () => begin(weakestLetters(mastery, 6)));

    setChildren(section, 
      h('h2', { id: 'quizHeading', class: 'section-title' }, 'Quiz'),
      h('p', { class: 'hint' }, `Testing the ${ALPHABETS[settings.get().alphabet].title}. Switch alphabets with the selector above.`),
      dailyCard(),
      h('div', { class: 'mode-grid', role: 'radiogroup', 'aria-label': 'Quiz mode' }, ...modeCards),
      h('div', { class: 'setup-row' },
        h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Round length' }, ...lengthBtns),
        best ? h('span', { class: 'best' }, `Best: ${best.toLocaleString()}`) : null,
      ),
      h('div', { class: 'cta-row' }, start, weak),
      seen ? h('h3', { class: 'section-subtitle' }, 'Your mastery') : null,
      seen ? masteryGrid() : null,
    );
  }

  function dailyCard(): HTMLElement {
    const alphabet = settings.get().alphabet;
    const today = dateKey(new Date());
    const done = loadDaily(store, alphabet, today);
    const card = h('div', { class: 'daily-card' },
      h('span', { class: 'daily-badge', 'aria-hidden': 'true' }, '📅'),
      h('div', { class: 'daily-text' },
        h('strong', {}, `Daily challenge #${dayNumber(today)}`),
        h('span', {}, done
          ? `Today: ${done.grid.filter(Boolean).length}/${done.grid.length} · ${done.score.toLocaleString()} pts. New questions tomorrow.`
          : 'The same 10 mixed questions for everyone today. One attempt.'),
        done ? h('span', { class: 'daily-grid', 'aria-hidden': 'true' }, done.grid.map((ok) => (ok ? '🟩' : '🟥')).join('')) : null,
      ),
    );
    const btn = done
      ? h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '📤'), 'Share')
      : h('button', { type: 'button', class: 'pill pill-primary' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '▶'), 'Play today');
    btn.addEventListener('click', () => (done ? void shareDaily(today, done) : beginDaily()));
    card.append(btn);
    return card;
  }

  async function shareDaily(date: string, r: DailyResult): Promise<void> {
    const text = shareText(date, settings.get().alphabet, r);
    try {
      if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast('Result copied — paste it anywhere');
      }
    } catch {
      /* user cancelled share */
    }
  }

  function beginDaily(): void {
    const alphabet = settings.get().alphabet;
    config.daily = true;
    config.focus = null;
    newBest = false;
    mastery = loadMastery(store, alphabet);
    const questions = generateDaily(dateKey(new Date()), alphabet);
    state = startQuiz({ mode: 'letter-to-word', alphabet, questions, now: now() });
    phase = 'play';
    window.clearInterval(tickTimer);
    renderPlay();
  }

  function masteryGrid(): HTMLElement {
    const words = ALPHABETS[settings.get().alphabet].letters;
    return h('div', { class: 'orb-grid orb-grid-small' },
      ...LETTERS.map((l) => orb(l, words[l] as string, { small: true, mastery: masteryScore(mastery[l]) })));
  }

  /* ---------------- play ---------------- */
  function begin(focus: string[] | null): void {
    config.focus = focus;
    config.daily = false;
    newBest = false;
    const alphabet = settings.get().alphabet;
    mastery = loadMastery(store, alphabet);
    const questions = generateQuestions(
      { mode: config.mode, alphabet, count: config.blitz ? 200 : ROUND_LENGTH, mastery, focus: focus ?? undefined },
      createRng((Date.now() ^ (Math.random() * 1e9)) >>> 0),
    );
    state = startQuiz({ mode: config.mode, alphabet, questions, now: now(), timeLimitMs: config.blitz ? BLITZ_MS : null });
    phase = 'play';
    window.clearInterval(tickTimer);
    if (config.blitz) tickTimer = window.setInterval(onTick, 200);
    renderPlay();
  }

  function onTick(): void {
    if (!state) return;
    const before = state.status;
    state = tick(state, now());
    updateHud();
    if (before !== 'done' && state.status === 'done') finish();
  }

  function hud(): HTMLElement {
    return h('div', { class: 'hud' },
      h('span', { class: 'hud-item', id: 'hudProgress' }),
      h('span', { class: 'hud-item hud-score', id: 'hudScore' }),
      h('span', { class: 'hud-item', id: 'hudStreak' }),
      h('div', { class: 'progress', 'aria-hidden': 'true' }, h('span', { class: 'progress-fill', id: 'hudBar' })),
    );
  }

  function updateHud(): void {
    if (!state) return;
    const left = timeLeft(state, now());
    const progress = section.querySelector('#hudProgress');
    const bar = section.querySelector<HTMLElement>('#hudBar');
    if (progress) {
      progress.textContent = left === null
        ? `${config.daily ? 'Daily · ' : ''}Q ${Math.min(state.index + 1, state.questions.length)} / ${state.questions.length}`
        : `⏱ ${Math.ceil(left / 1000)}s`;
    }
    if (bar) {
      const frac = left === null ? state.index / state.questions.length : 1 - left / BLITZ_MS;
      bar.style.width = `${Math.min(100, frac * 100)}%`;
    }
    const score = section.querySelector('#hudScore');
    if (score) score.textContent = state.score.toLocaleString();
    const streak = section.querySelector('#hudStreak');
    if (streak) {
      const mult = state.streak >= 7 ? 3 : state.streak >= 4 ? 2 : 1;
      streak.textContent = state.streak > 0 ? `🔥 ${state.streak}${mult > 1 ? `  ×${mult}` : ''}` : '🔥 0';
    }
  }

  function renderPlay(): void {
    if (!state) return;
    const q = currentQuestion(state);
    if (!q) return finish();

    const quit = h('button', { type: 'button', class: 'link-btn' }, '✖ Quit (Esc)');
    quit.addEventListener('click', quitToSetup);

    const card = h('div', { class: 'q-card', id: 'qCard' });
    const answerArea = h('div', { class: 'answer-area' });
    const feedback = h('p', { class: 'feedback', id: 'feedback', 'aria-live': 'off' });
    buildQuestion(q, card, answerArea);

    setChildren(section, 
      h('h2', { id: 'quizHeading', class: 'sr-only' }, 'Quiz in progress'),
      hud(),
      card,
      feedback,
      answerArea,
      h('div', { class: 'quiz-footer' }, quit),
    );
    updateHud();
    announce(describe(q));
    section.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    if (q.mode === 'listen') void speak(q.word);
  }

  function describe(q: Question): string {
    switch (q.mode) {
      case 'letter-to-word': return `Which word is the letter ${q.letter}?`;
      case 'word-to-letter': return `Which letter is ${q.word}? Press the letter key.`;
      case 'listen': return 'Listen, then press the letter you hear.';
      case 'spell': return `Spell the word ${q.word.split('').join(' ')} phonetically.`;
    }
  }

  function buildQuestion(q: Question, card: HTMLElement, area: HTMLElement): void {
    switch (q.mode) {
      case 'letter-to-word': {
        card.style.setProperty('--c', colorFor(q.letter));
        card.append(h('span', { class: 'q-label' }, 'Which word is…'), h('span', { class: 'q-glyph' }, q.letter));
        const grid = h('div', { class: 'choices' });
        q.choices.forEach((choice, i) => {
          const b = h('button', { type: 'button', class: 'choice', 'data-choice': choice, ...(i === 0 ? { 'data-autofocus': true } : {}) },
            h('kbd', {}, String(i + 1)), choice);
          b.addEventListener('click', () => submit(choice));
          grid.append(b);
        });
        area.append(grid);
        break;
      }
      case 'word-to-letter':
      case 'listen': {
        if (q.mode === 'word-to-letter') {
          card.append(h('span', { class: 'q-label' }, 'Which letter is…'), h('span', { class: 'q-word' }, q.word));
        } else {
          const replay = h('button', { type: 'button', class: 'replay', 'aria-label': 'Play the word again (Space)', 'data-autofocus': true }, '🔊');
          replay.addEventListener('click', () => void speak(q.word));
          card.append(h('span', { class: 'q-label' }, 'Press the letter you hear'), replay, h('span', { class: 'q-sub' }, 'Space to replay'));
        }
        const pad = h('div', { class: 'keypad', 'aria-label': 'Letters' });
        LETTERS.forEach((l, i) => {
          const k = h('button', { type: 'button', class: 'key', style: `--c:${colorFor(l)}`, 'data-key': l, ...(q.mode === 'word-to-letter' && i === 0 ? { 'data-autofocus': true } : {}) }, l);
          k.addEventListener('click', () => submit(l));
          pad.append(k);
        });
        area.append(h('p', { class: 'hint center' }, 'Press a key on your keyboard, or tap below'), pad);
        break;
      }
      case 'spell': {
        card.append(
          h('span', { class: 'q-label' }, 'Spell it out'),
          h('div', { class: 'spell-tiles' }, ...q.letters.map((l, i) =>
            h('span', { class: 'tile spell-tile', style: `--c:${colorFor(l)}`, 'data-i': i },
              h('span', { class: 'tile-glyph' }, l), h('span', { class: 'tile-word' }, '?')))),
        );
        const input = h('input', {
          type: 'text', class: 'spell-input', 'aria-label': `Phonetic spelling of ${q.word}`,
          placeholder: 'e.g. Charlie Alfa Bravo', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'data-autofocus': true,
        });
        input.addEventListener('input', () => {
          const ok = spellProgress(input.value, q.answer);
          card.querySelectorAll<HTMLElement>('.spell-tile').forEach((t, i) => {
            t.classList.toggle('is-done', ok[i] === true);
            const w = t.querySelector('.tile-word');
            if (w) w.textContent = ok[i] ? (q.answer[i] as string) : '?';
          });
          if (ok.every(Boolean)) submit(input.value);
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit(input.value);
          }
        });
        const skipBtn = h('button', { type: 'button', class: 'pill' }, 'Give up');
        skipBtn.addEventListener('click', () => {
          if (!state) return;
          applyResult(skip(state, now()));
        });
        area.append(h('div', { class: 'spell-row' }, input, skipBtn));
        break;
      }
    }
  }

  let lastInput = '';

  function submit(input: string): void {
    if (!state || state.status !== 'asking') return;
    lastInput = input;
    applyResult(answer(state, input, now()));
  }

  function applyResult(nextState: QuizState): void {
    if (!state) return;
    const q = currentQuestion(state);
    state = nextState;
    const rec = state.history[state.history.length - 1];
    const last = state.last;
    if (!q || !rec || !last) return;

    // Mastery: spell mode records per-letter at the averaged time.
    for (const l of rec.letters) mastery = record(mastery, l, rec.correct, rec.ms / rec.letters.length);
    saveMastery(store, state.alphabet, mastery);

    const card = section.querySelector<HTMLElement>('#qCard');
    const fb = section.querySelector<HTMLElement>('#feedback');
    card?.classList.add(last.correct ? 'is-correct' : 'is-wrong');
    section.querySelectorAll<HTMLButtonElement>('.choice, .key, .spell-input, .spell-row .pill').forEach((b) => (b.disabled = true));

    // Highlight the right answer on choice / keypad modes.
    const expected = q.mode === 'spell' ? null : q.answer;
    if (expected) section.querySelector(`[data-choice="${CSS.escape(expected)}"], [data-key="${CSS.escape(expected)}"]`)?.classList.add('is-answer');
    if (expected && !last.correct && lastInput) {
      section.querySelector(`[data-choice="${CSS.escape(lastInput)}"], [data-key="${CSS.escape(lastInput)}"]`)?.classList.add('is-wrong-pick');
    }
    lastInput = '';
    if (q.mode === 'spell') {
      card?.querySelectorAll<HTMLElement>('.spell-tile').forEach((t, i) => {
        const w = t.querySelector('.tile-word');
        if (w) w.textContent = q.answer[i] as string;
      });
    }

    if (fb) {
      fb.className = `feedback ${last.correct ? 'good' : 'bad'}`;
      fb.textContent = last.correct
        ? `+${last.points}${state.streak >= 3 ? `  🔥 ${state.streak} in a row` : ''}`
        : `It was: ${q.mode === 'letter-to-word' ? `${q.letter} = ${last.expected}` : q.mode === 'spell' ? last.expected : `${q.letter} = ${q.word}`}`;
    }
    announce(last.correct ? `Correct. Plus ${last.points}.` : `Not quite. ${fb?.textContent ?? ''}`);
    if (last.correct && card) burst(card);
    if (!last.correct) navigator.vibrate?.(80);
    updateHud();

    window.clearTimeout(advanceTimer);
    advanceTimer = window.setTimeout(advance, last.correct ? CORRECT_PAUSE : WRONG_PAUSE);
  }

  function advance(): void {
    if (!state || state.status !== 'feedback') return;
    window.clearTimeout(advanceTimer);
    stopSpeaking();
    state = next(state, now());
    if (state.status === 'done') finish();
    else renderPlay();
  }

  function burst(card: HTMLElement): void {
    if (reducedMotion()) return;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const dot = h('span', {
        class: 'burst',
        style: `--dx:${Math.cos(a) * 120}px;--dy:${Math.sin(a) * 90}px;--bc:${NEONS[i % NEONS.length]}`,
        'aria-hidden': 'true',
      });
      card.append(dot);
      window.setTimeout(() => dot.remove(), 700);
    }
  }

  /* ---------------- results ---------------- */
  function finish(): void {
    if (!state) return;
    window.clearInterval(tickTimer);
    window.clearTimeout(advanceTimer);
    stopSpeaking();
    phase = 'results';
    if (config.daily) {
      const today = dateKey(new Date());
      if (!loadDaily(store, state.alphabet, today)) {
        saveDaily(store, state.alphabet, today, { score: state.score, grid: state.history.map((r) => r.correct) });
      }
      renderResults();
      return;
    }
    const key = bestKey(config);
    const prev = Number(store.get(key) ?? 0);
    if (state.score > prev) {
      store.set(key, String(state.score));
      newBest = prev > 0;
    }
    renderResults();
  }

  function renderResults(): void {
    if (!state) return;
    const pct = Math.round(accuracy(state) * 100);
    const again = h('button', { type: 'button', class: 'pill pill-primary pill-big', 'data-autofocus': true }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '↻'), 'Play again');
    again.addEventListener('click', () => begin(config.focus));
    const weak = config.mode !== 'spell' ? h('button', { type: 'button', class: 'pill' }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '🎯'), 'Practise weak letters') : null;
    weak?.addEventListener('click', () => begin(weakestLetters(mastery, 6)));
    const change = h('button', { type: 'button', class: 'pill' }, config.daily ? 'Back to quiz menu' : 'Change mode');
    change.addEventListener('click', quitToSetup);
    const today = dateKey(new Date());
    const dailyResult = config.daily ? loadDaily(store, state.alphabet, today) : null;
    const shareBtn = dailyResult
      ? h('button', { type: 'button', class: 'pill pill-primary pill-big', 'data-autofocus': true }, h('span', { class: 'pill-icon', 'aria-hidden': 'true' }, '📤'), 'Share result')
      : null;
    shareBtn?.addEventListener('click', () => dailyResult && void shareDaily(today, dailyResult));

    const missed = [...new Set(state.history.filter((r) => !r.correct).flatMap((r) => r.letters))];
    const words = ALPHABETS[state.alphabet].letters;

    setChildren(section, 
      h('h2', { id: 'quizHeading', class: 'section-title' }, config.daily ? `Daily #${dayNumber(today)} complete` : newBest ? '★ New best! ★' : 'Round complete'),
      h('p', { class: 'big-score' }, state.score.toLocaleString()),
      h('dl', { class: 'stats' },
        h('div', {}, h('dt', {}, 'Accuracy'), h('dd', {}, `${pct}%`)),
        h('div', {}, h('dt', {}, 'Correct'), h('dd', {}, `${state.correctCount} / ${state.answered}`)),
        h('div', {}, h('dt', {}, 'Best streak'), h('dd', {}, String(state.bestStreak))),
      ),
      missed.length
        ? h('div', { class: 'missed' }, h('h3', { class: 'section-subtitle' }, 'To review'),
            h('div', { class: 'word-row' }, ...missed.map((l) => h('span', { class: 'tile', style: `--c:${colorFor(l)}` },
              h('span', { class: 'tile-glyph' }, l), h('span', { class: 'tile-word' }, words[l] as string)))))
        : h('p', { class: 'hint center' }, 'Flawless. 🎉'),
      dailyResult ? h('p', { class: 'daily-grid big', 'aria-label': `${dailyResult.grid.filter(Boolean).length} of ${dailyResult.grid.length} correct` }, dailyResult.grid.map((ok) => (ok ? '🟩' : '🟥')).join('')) : null,
      h('div', { class: 'cta-row' }, ...(config.daily ? [shareBtn, change] : [again, weak, change])),
      h('h3', { class: 'section-subtitle' }, 'Your mastery'),
      masteryGrid(),
    );
    announce(`Round complete. Score ${state.score}. Accuracy ${pct} percent.`);
    section.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }

  function quitToSetup(): void {
    window.clearInterval(tickTimer);
    window.clearTimeout(advanceTimer);
    stopSpeaking();
    state = null;
    renderSetup();
  }

  /* ---------------- keyboard ---------------- */
  function onKey(e: KeyboardEvent): void {
    if (phase !== 'play' || !state || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      return quitToSetup();
    }
    if (state.status === 'feedback' && e.key === 'Enter') {
      e.preventDefault();
      return advance();
    }
    if (state.status !== 'asking') return;
    const q = currentQuestion(state);
    if (!q) return;
    if (q.mode === 'letter-to-word' && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      submit(q.choices[Number(e.key) - 1] as string);
    } else if ((q.mode === 'word-to-letter' || q.mode === 'listen') && /^[a-z]$/i.test(e.key)) {
      e.preventDefault();
      submit(e.key.toUpperCase());
    } else if (q.mode === 'listen' && e.key === ' ') {
      e.preventDefault();
      void speak(q.word);
    }
  }

  document.addEventListener('keydown', onKey);
  const unsub = settings.subscribe(() => {
    if (phase !== 'play') renderSetup();
  });

  renderSetup();

  return () => {
    window.clearInterval(tickTimer);
    window.clearTimeout(advanceTimer);
    document.removeEventListener('keydown', onKey);
    unsub();
  };
}
