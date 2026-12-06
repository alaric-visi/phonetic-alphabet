# Roadmap: Phonetic Alphabet

Five phases, each one shippable. Every phase leaves the app working and deployable. The later phases build on the module split already in place: `alphabet` → `convert` → `render`.

| Phase | Theme | Outcome |
|---|---|---|
| 0 | Foundations | TypeScript project, tests, XSS fix. **Done.** |
| 1 | Correctness & core usability | Correct alphabets, copy, speak, share, accessible. **Done.** |
| 2 | Visual redesign | "Neon arcade on black" design system from the style guide. **Done** (light theme deferred). |
| 3 | Quiz | Four quiz modes, scoring, per-letter mastery. **Done.** |
| 4 | Polish & delivery | App shell, offline/PWA, e2e tests, performance budget. **Done.** |

## Status (6 Dec 2026): all phases done

Everything in Phases 1–4 is built, including the optional Daylight theme from Phase 2.6.

**Phase 4 as delivered:**
- **App shell:** hash routes for Convert, Learn and Quiz.
- **PWA:** vite-plugin-pwa with a precached app shell and font, installable, updates itself, and shows a "ready offline" toast.
- **Testing:** 48 unit tests and 46 Playwright tests on desktop and mobile. The Playwright tests cover every flow, axe on all pages in both themes, reduced motion and offline reload. GitHub Actions runs them on every push.
- **Performance:** JS is about 15 kB gzipped (39 kB raw), well under the 30 kB gzipped budget, and the app has no runtime dependencies.
- **Embedding:** the theme can be set with `?theme=` or `postMessage` (see README), as well as by the in-app ◐/☾/☀ button.
- **Nice-to-haves:**
  - Daily challenge with a shareable emoji grid.
  - Two more alphabets: Able Baker (1943) and German DIN 5009:2022.
  - PNG image export.

**Changes from the plan:**
- Letter glyphs use the regular pixel weight. The bold W and M were hard to read.
- "Learn" is the circle chart with mastery rings rather than flashcards. Letter → Word mode already works as a flashcard drill.
- The alphabet picker became a dropdown, since four alphabets made a segmented control too cramped on mobile.
- Spanish was left out because it has no single official spelling alphabet.

**Ideas for later:**
- Voice answers in Listen mode (SpeechRecognition, Chrome-only for now).
- A daily-challenge streak counter.
- Lighthouse checks in CI.

---

## Style guide: what we're taking from the references

The three screenshots point in the same direction: **saturated colour on pure black, chunky type, grids of tiles, and toy-like interaction.**

| Reference | What we take from it | What we leave behind |
|---|---|---|
| **Blinkee.com** | Pure black canvas. Every item gets its own neon colour. A dense, scannable grid of items. A big multi-colour wordmark. Glow. | Clutter, tiny text, link-soup sidebars |
| **Neverthink** | Pixel-mosaic hero background. Chunky pixel wordmark with a hard 3D drop shadow. Dark panels with rounded cards. A single hot-magenta "active" outline. Emoji-in-a-circle icons. Clear tabs (Settings / Remote / Favorites). | Nothing major. This is the closest match for overall structure. |
| **Pallo (cesmes.fi)** | A grid of solid circles in many colours, set on black. Circles that *split into smaller circles* when you hover. Pure play. | Lack of labels and affordance |

### Design tokens (Phase 2)

```css
:root {
  /* Canvas */
  --bg: #000;            --panel: #121212;      --panel-2: #1c1c1c;
  --line: #2a2a2a;       --text: #fff;          --text-dim: #a3a3a3;

  /* Neon set: one colour per letter, cycled A→Z */
  --neon-magenta: #ff2bd6;  --neon-lime:   #9dff1f;  --neon-cyan:  #1fe7ff;
  --neon-yellow:  #ffe11f;  --neon-orange: #ff8a1f;  --neon-violet:#8b5cff;
  --neon-red:     #ff3b3b;  --neon-green:  #1fff8a;  --neon-blue:  #2b8cff;

  --accent: var(--neon-magenta);     /* focus / active, as in Neverthink */
  --radius: 14px;  --radius-pill: 999px;
  --shadow-hard: 4px 4px 0 #000, 6px 6px 0 var(--accent);   /* 3D pixel shadow */
  --glow: 0 0 12px currentColor;

  --font-display: "Silkscreen", "Press Start 2P", monospace;  /* headings & letters only */
  --font-body: system-ui, "Segoe UI", sans-serif;            /* everything readable */
}
```

Rules:

- **Pixel font only at display sizes:** wordmark, big letters, scores. Body text stays readable.
- **Colour comes from the letter, not from the UI.** Each letter has a fixed colour: A is always magenta, B always lime, and so on. The converter, the reference grid and the quiz all share these colours, so learners build colour↔letter memory.
- **Neon text on black must meet WCAG AA (4.5:1).** All the neons above pass on `#000`. Never put neon text on another neon. When a neon is used as a fill, the text on it is black.
- **Motion respects `prefers-reduced-motion`.** Mosaic shimmer, glow pulses and circle splits all switch off.

---

## Phase 1: Correctness & core usability

**Goal:** the tool is correct, and it's fast to use for the real job: reading something out over the phone.

1. **Alphabet sets** (`src/alphabets/`)
   - `nato.ts`: the official ICAO/NATO set (Alfa, Bravo … Juliett … X-ray, Yankee, Zulu).
   - `uk-classic.ts`: the British words from the current table, kept as a set of their own.
   - Selector: segmented control. Choice saved to `localStorage`.
   - Title, subtitle and reference heading follow the selected set. This fixes the UK/NATO mismatch.
   - Optional "aviation digits" toggle: Tree, Fower, Fife, Niner.
2. **Punctuation names**, e.g. `@` → "at", `.` → "dot", `-` → "dash", `/` → "slash", `_` → "underscore". Emails and URLs are the most common real input.
3. **Output actions** (a sticky toolbar under the output):
   - **Copy** as plain text, using the existing `tokensToText`. Show a toast on success.
   - **Speak**: read aloud with the Web Speech API, preferring an `en-GB` voice. The current letter is highlighted while it's spoken. Includes a speed control.
   - **Clear.**
   - **Share link**: text in the URL hash (`#t=…`), so personal text never reaches the server.
4. **Word grouping:** show each word of input as its own row or card, not one long inline run. "[space]" tokens become visual gaps.
5. **Keyboard & a11y:**
   - Autofocus the textarea.
   - Shortcuts: `Esc` clears, `Ctrl/⌘+Enter` speaks, `Ctrl/⌘+Shift+C` copies.
   - Visible focus rings.
   - Real `<h1>`, landmarks and labelled buttons.
6. **Mobile:** single column, a large tap target for Speak, and the reference grid collapsed behind a disclosure.

**Done when:**
- NATO is correct, tested against the ICAO list.
- Copy, Speak and Share work in Chrome, Safari and Firefox.
- axe shows no violations.
- Unit tests cover every alphabet and every punctuation mapping.

---

## Phase 2: Visual redesign

**Goal:** apply the style guide. Everything from Phase 1 keeps working; only the look changes.

1. **Tokens & base:** add the CSS custom properties above in `src/styles/tokens.css`. Self-host the display font, subset to A–Z, 0–9 and basic punctuation.
2. **Hero (Neverthink):**
   - A canvas pixel mosaic in the neon set. It shimmers slowly, and is static when reduced motion is on.
   - Over it, a pixel wordmark "PHONETIC" with a hard 3D shadow.
   - Tabs **Convert · Learn · Quiz** sit under the hero. They're inactive until Phase 3/4.
3. **Letter tiles (Blinkee grid):** each converted letter becomes a tile with:
   - a big pixel glyph in the letter's colour, with glow
   - the word underneath in body font
   - a rounded dark panel and a 1px border in the letter colour
   - a fade-and-rise animation as tiles appear, staggered 20ms apart

   Unknown characters get a grey tile and spaces get a gap.
4. **Reference grid (Pallo):** 26 solid neon circles on black, each showing its letter.
   - On hover or focus, a circle **splits into four smaller circles**, then reveals the word. This is Pallo's interaction, made useful.
   - Clicking a circle speaks the word.
   - Digits get a second, smaller row.
5. **Controls:**
   - Pill buttons with an emoji or icon in a circle (Neverthink's "Specials" row): 📋 Copy, 🔊 Speak, 🔗 Share, ✖ Clear.
   - The active or pressed state uses the magenta outline.
6. **Dark only by default.** The parent site's Dark/Light toggle can map to a "Daylight" theme: same tiles on `#f5f5f5`, neons darkened for contrast. This is optional and can wait.

**Done when:**
- Lighthouse accessibility score is 100.
- Visual regression snapshots exist for 3 breakpoints.
- No layout shift once the font loads (`font-display: optional`, or size-adjust on the fallback).

---

## Phase 3: Quiz

**Goal:** a short, replayable quiz that teaches the alphabet, not just tests it.

### Modes

| Mode | Prompt | Answer | Input |
|---|---|---|---|
| **Letter → Word** | a big tile showing **K** | "Kilo" | 4 choices, or typed (fuzzy match, case-insensitive) |
| **Word → Letter** | the word "Sierra" | **S** | a keypress on the physical keyboard, or an on-screen A–Z grid |
| **Spell it** | a short word, e.g. `CAB` | "Charlie Alfa Bravo" | typed; each word is checked live and its tile lights up when correct |
| **Listen** | a word spoken aloud (Web Speech) | the letter | keypress (stretch: answer by voice with SpeechRecognition where supported) |

### Rules & feel

- A round has 10 questions. Optional 60-second "Blitz" mode.
- Scoring:
  - +100 for a correct answer
  - a speed bonus up to +50
  - a streak multiplier ×1 → ×3
  - a wrong answer shows the correct one for 1.5s, in the letter's colour, then moves on
- Feedback borrows from Blinkee and Pallo:
  - correct: the tile glows and bursts into small circles
  - wrong: a short shake

  Haptics on mobile (`navigator.vibrate`) when available.
- **Results screen:** score, accuracy, best streak and a **mastery grid**. This is the Pallo circle grid again, with circle size and brightness standing for how well you know each letter. Includes a "Practise weak letters" button.

### Learning logic

- Per-letter stats are kept in `localStorage`: attempts, correct answers and average response time.
- The question picker is weighted. Letters with lower accuracy or slower answers come up more often (a light Leitner-box approach). Never show the same letter twice in a row.
- Only the selected alphabet set is quizzed, and stats are kept separately for each set.

### Architecture

```
src/quiz/
  engine.ts     pure state machine: idle → asking → feedback → … → results
  questions.ts  generators per mode; seeded RNG for testable output
  scoring.ts    points, streak, bonus (pure)
  mastery.ts    load/save/update per-letter stats (storage injected)
  view.ts       DOM rendering for the quiz screen
```

- The engine has no DOM and no timers inside it. Time is passed in as an argument, so it can be fully unit-tested.
- The view subscribes to engine state.
- Answer matching reuses `convert.ts` and the alphabet modules, so the quiz and converter can never disagree.

**Done when:**
- Engine, scoring and mastery have ≥90% test coverage.
- Every mode can be completed with the keyboard alone.
- The screen reader announces each question and its feedback.
- A full round takes about 2 minutes.

---

## Phase 4: Polish & delivery

1. **App shell:**
   - Hash router for `#/convert`, `#/learn` and `#/quiz`.
   - "Learn" is the reference grid, plus flashcards built on the quiz engine's Letter → Word mode with no scoring.
2. **PWA:** a manifest, plus a service worker (vite-plugin-pwa) so the app works offline. It's useful in exactly the places where you'd need a phonetic alphabet.
3. **Testing:** Playwright e2e for convert, copy, the quiz round-trip and reduced motion. Run it in CI (GitHub Actions) on every push.
4. **Performance budget:**
   - JS under 30 kB gzipped
   - LCP under 1.5s on mid-range mobile
   - no runtime dependencies
5. **Embedding:** build output drops into MikeHiggins.me.uk/apps. It reads the site's Dark/Light setting through `prefers-color-scheme` or a `data-theme` attribute.
6. **Nice-to-haves:**
   - Daily challenge with a shareable emoji-grid result, Wordle-style.
   - More alphabet sets (German DIN 5009, Spanish, etc.).
   - Export the output as an image card.

---

## Suggested order of work

1. Phase 1, items 1–3. This gets the biggest usability win and fixes the correctness bug.
2. Phase 2, items 1–3. The visual identity lands early, which makes Phase 3 easier to design.
3. Phase 3, starting with Letter → Word and Word → Letter, then Spell it, then Listen.
4. The rest of Phase 2, then Phase 4.
