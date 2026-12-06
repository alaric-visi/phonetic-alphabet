# Phonetic Alphabet

> **Alpha to Zulu. Loud and clear.**

A fast, zero-framework, offline-first Progressive Web App for converting text into phonetic alphabets, hearing it read aloud via the Web Speech API, learning letters on an interactive chart, and drilling recall with an adaptive quiz and seeded daily challenge.

![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-5A0FC8?logo=pwa&logoColor=white)
![Vitest](https://img.shields.io/badge/Unit%20Tests-48%20passing-6E9F18?logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/E2E%20%2B%20a11y-Playwright%20%2B%20axe-2EAD33?logo=playwright&logoColor=white)

![Phonetic Alphabet — Convert view in Dark theme](docs/screenshots/convert-dark.png)

---

## Screenshots

| Convert (Daylight Theme) | Learn (Interactive Chart) |
| :---: | :---: |
| ![Convert view in Daylight theme](docs/screenshots/convert-light.png) | ![Learn view with splitting letter circles](docs/screenshots/learn.png) |

| Quiz (Adaptive & Daily Challenge) |
| :---: |
| ![Quiz view showing an active question](docs/screenshots/quiz.png) |

---

## Features

### Supported Alphabets
Persisted in `localStorage` across sessions, with automatic BCP-47 speech voice selection per alphabet:
- **NATO / ICAO** (`en-GB`): Official spellings (*Alfa*, *Juliett*).
- **UK Classic** (`en-GB`): Traditional British phonetic set (*Apple*, *Freddie*, *London*, *Monkey*…).
- **Able Baker (1943)** (`en-GB`): Historic 1943–1956 US–UK Combined Communications Board alphabet.
- **German — DIN 5009:2022** (`de-DE`): Modern German city-name spelling table (*Aachen*, *Berlin*…), including `Ä` (*Umlaut Aachen*), `Ö` (*Umlaut Offenbach*), `Ü` (*Umlaut Unna*), and `ß`/`ẞ` (*Eszett*).
- **Aviation Digits**: Optional toggle replacing `3`, `4`, `5`, `9` with *Tree*, *Fower*, *Fife*, *Niner*.
- **Punctuation**: Named spoken equivalents for common symbols (`@` *At*, `.` *Dot*, `-` *Dash*, etc.).

### Convert (`#/convert`)
- **Word-grouped tile output**: One horizontal tile row per input word with color-coded neon glyphs.
- **Speech synthesis**: Reads tokens aloud at `0.7×` (Slow), `1.0×` (Normal), or `1.3×` (Fast), highlighting and scrolling to each tile in sync with `SpeechSynthesisUtterance`.
- **Shareable links**: Encodes input directly into the URL hash (`#/convert?t=...`) — zero server round-trips and full privacy.
- **Canvas PNG export**: Renders the current tile layout to a crisp PNG in the active Dark or Daylight theme via `exportImage.ts`.
- **Keyboard shortcuts**: `Ctrl/⌘ + Enter` speak/stop, `Ctrl/⌘ + Shift + C` copy plain text, `Esc` clear.

### Learn (`#/learn`)
- **Interactive chart**: Every letter renders as a color-coded circle that splits into four quadrants on hover/focus to reveal its phonetic word; clicking or pressing speaks the word aloud.
- **Mastery rings**: Visual progress rings reflect per-letter accuracy recorded by the quiz engine.

### Quiz (`#/quiz`)
- **Four question modes**:
  - *Letter → Word*: Multiple choice (`1`–`4` keys).
  - *Word → Letter*: Direct keyboard letter entry.
  - *Spell it*: Multi-character spelling drill where tiles illuminate as each word is matched (German umlauts accepted with or without diacritics).
  - *Listen*: Audio-first recall (`Space` to replay).
- **Formats**: Standard 10-question round, 60-second **Blitz**, targeted **Practise weak letters** mode, and a **Daily Challenge**.
- **Adaptive weighting**: Tracks per-letter mastery in `localStorage` and weights weak letters higher during question generation.
- **Scoring model** (`src/quiz/scoring.ts`):
  $$\text{Points} = \bigl(100 + \text{speedBonus}\bigr) \times \text{streakMultiplier}$$
  - Speed bonus scales linearly from `50` down to `0` across an `8000 ms` window.
  - Streak multiplier scales from `×1` (1–3) to `×2` (4–6) to `×3` (7+).
- **Seeded Daily Challenge**: Uses a deterministic PRNG (`src/quiz/rng.ts`) seeded by UTC date and alphabet ID so everyone gets the same 10 mixed questions per day, with a shareable emoji result grid.

---

## Technical Architecture

### Zero Runtime Framework Overhead
The application is written in strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`) with **no runtime UI framework** — the only runtime dependency is `@fontsource/silkscreen` for the self-hosted pixel display font. The production JavaScript bundle is **~15 kB gzipped**.

- **Safe DOM Construction**: `src/dom.ts` provides a typed `h()` hyperscript helper that builds DOM nodes directly without `innerHTML`, eliminating XSS vectors when rendering user text or shared URL payloads.
- **Pure Functional Core**: Conversion (`src/convert.ts`), image tile layout (`src/exportImage.ts`), and the entire quiz engine (`src/quiz/*`) are pure, side-effect-free TypeScript modules tested directly in Vitest without DOM coupling.
- **Resilient Persistence**: `src/storage.ts` wraps `localStorage` in defensive try/catch guards so private browsing or quota errors degrade gracefully.
- **PWA & Offline Support**: Configured via `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`). Assets (`js`, `css`, `html`, `woff2`, `png`, `svg`) are precached automatically, and `src/main.ts` surfaces a *"Ready to work offline"* toast on first install.
- **Accessibility (WCAG AA)**:
  - Both Dark and Daylight palettes are tuned to meet WCAG AA contrast across every letter tile.
  - Full keyboard navigation, skip link, semantic landmarks, and polite `aria-live` announcements (`#announcer`).
  - Honors `prefers-reduced-motion` to disable canvas mosaic and tile animations.
  - Continuously verified with `@axe-core/playwright` across all views and themes.

### Theme & Iframe Host Integration
The theme defaults to `auto` (`prefers-color-scheme`) and is resolved before first paint via an inline script in `index.html` to prevent a flash of unstyled content. When embedded in a host page, the theme can be controlled via query string or `postMessage`:

```html
<iframe id="phonetic" src="/apps/phonetic/?theme=dark" title="Phonetic alphabet"></iframe>
<script>
  document.getElementById('phonetic').contentWindow
    .postMessage({ type: 'phonetic:theme', theme: 'light' }, '*'); // 'dark' | 'light' | 'auto'
</script>
```

---

## Project Structure

```text
├── index.html                  # App shell, pre-paint theme script, semantic landmarks
├── vite.config.ts              # Vite + VitePWA (Workbox) + Vitest configuration
├── playwright.config.ts        # Desktop Chrome + Pixel 7 mobile E2E config
├── tsconfig.json               # Strict TypeScript compiler configuration
├── public/icons/               # App icons (favicon, apple-touch-icon, maskable PWA icons)
├── docs/screenshots/           # README screenshots
├── src/
│   ├── main.ts                 # Entry point, settings bar, hash router, SW registration
│   ├── alphabets.ts            # NATO, UK classic, Able Baker, DIN 5009, digits, punctuation
│   ├── convert.ts              # Pure tokenizer (text → Token[]), word grouping, text export
│   ├── colors.ts               # Theme-aware palette tokens & canvas hex values
│   ├── theme.ts                # auto/dark/light resolution, ?theme= & postMessage hooks
│   ├── exportImage.ts          # Pure tile layout math + HTML5 Canvas PNG renderer
│   ├── render.ts               # Token rows → accessible DOM tiles (no innerHTML)
│   ├── speech.ts               # Web Speech API wrapper with BCP-47 voice matching
│   ├── settings.ts             # Reactive persisted store (alphabet, aviation digits, theme)
│   ├── storage.ts              # Safe localStorage wrapper
│   ├── router.ts               # Hash router (#/convert, #/learn, #/quiz)
│   ├── mosaic.ts               # Animated pixel-mosaic hero canvas
│   ├── dom.ts                  # Typed h() element factory & toast notifications
│   ├── styles.css              # Design tokens (dark + daylight) and component styles
│   ├── views/
│   │   ├── convert.ts          # Convert view & keyboard shortcuts
│   │   ├── learn.ts            # Interactive splitting-circle alphabet chart
│   │   └── quiz.ts             # Quiz UI, blitz timer, daily challenge & share grid
│   └── quiz/
│       ├── engine.ts           # Stateful quiz session controller
│       ├── questions.ts        # Weighted question generator across all 4 modes
│       ├── daily.ts            # Deterministic UTC daily challenge generator
│       ├── matching.ts         # Fuzzy/diacritic-tolerant answer matching
│       ├── scoring.ts          # Speed bonus & streak multiplier math
│       ├── mastery.ts          # Per-letter accuracy tracking & weak-letter weighting
│       └── rng.ts              # Seeded PRNG for reproducible daily rounds
├── tests/                      # Vitest unit tests (48 tests across 3 suites)
└── e2e/                        # Playwright + axe-core browser tests (desktop + mobile)
```

---

## Getting Started

### Prerequisites
- **Node.js 18+** (npm included)

### Local Development
```bash
npm install
npm run dev          # Vite dev server with HMR
```

### Build & Preview
```bash
npm run build        # tsc --noEmit && vite build → dist/
npm run preview      # Serve production dist/ locally (http://localhost:4173/)
```

### Testing & Verification
```bash
npm run typecheck    # TypeScript strict type-check
npm test             # 48 unit tests (Vitest + jsdom)
npm run e2e          # Desktop + mobile Playwright suite (includes axe-core a11y + offline)
npm run test:all     # Run typecheck, unit tests, and E2E suite
```

> First time running Playwright? Install Chromium with `npx playwright install chromium`, or point at an existing Chrome binary via `CHROME_PATH="/path/to/chrome" npm run e2e`.

---

## Deployment

`vite.config.ts` uses `base: './'`, so the generated `dist/` directory is 100% static and self-contained (bundled fonts, icons, manifest, and Workbox service worker). It can be deployed to any static host or sub-path (e.g. GitHub Pages, Netlify, Cloudflare Pages, or `/apps/phonetic/`) without external CDN dependencies.

---

## License

See [LICENSE](LICENSE) for details.
