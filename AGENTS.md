# Reada — project brief for AI sessions

Reada is a **minimalist, Apple Books–inspired EPUB reader** built for the owner's
personal use. iOS-first but cross-platform. The design was mocked in Claude Design
and handed off; the source of truth lives in `design/` (read it before changing UI).

## How we work (spec-driven)
- We use **OpenSpec** (`openspec/`). Before building a feature, look for / create a
  change proposal. Specs are the durable memory across sessions — keep them current.
- The original design + intent: `design/Reada.dc.html` (the mockup),
  `design/design-chat.md` (the full back-and-forth — *where the intent lives*),
  `design/add-book-screen.png`, `design/HANDOFF_README.md`.

## Stack
- **Expo SDK 54**, Expo Router (file-based), React Native 0.81, React 19, TypeScript.
- Developed and tested with **Expo Go** on a real iPhone. This is a hard constraint.
- ⚠️ **Pinned to SDK 54 on purpose** — that's the SDK the App Store **Expo Go** runs.
  `create-expo-app@latest` installs a newer SDK (56) that Expo Go can't load yet, so
  do **not** bump to 55/56 until the App Store Expo Go supports it. To check: `npx expo-doctor`.

## ⚠️ Expo Go constraint (do not break this)
Only use libraries that run in **Expo Go**: modules bundled in the Expo SDK, plus
pure-JS / WebView-based libs. **No custom native modules and no config plugins that
require a development build.** If a feature needs that, flag it before adding.

## Reading engine
- **EPUB only.** EPUB is reflowable (font size, themes, alignment) — the real
  "Apple Books" experience. PDF is fixed-layout and is intentionally *not* supported.
  Tell users to convert PDF/Word → EPUB on desktop with **Calibre** (no on-device
  conversion — those are heavy desktop engines).
- Reader = **`@epubjs-react-native/core`** (epub.js inside `react-native-webview`).
  WebView-based, so it works in Expo Go. We render our own chrome (top bar, bottom
  progress, "aA" type panel) over it to match the design.
- Reading typography (research-tuned, see `openspec` reader spec): left-aligned + hyphens,
  line-height default ~1.55 (adjustable), reading column capped at ~640px and centered on
  large screens, and the body face is **Newsreader** embedded into the WebView via an
  `@font-face` injected with `useReader().injectJavascript` (reusing the bundled TTF asset;
  falls back to New York / Georgia). The text column is inset to sit fully between the
  fading top/bottom bars (bar heights measured via `onLayout`).

### 🐞 Known gotcha — file-system adapter
`@epubjs-react-native/expo-file-system` (v1.1.4) is **broken on SDK 54+**: it calls
`readAsStringAsync`, `documentDirectory`, `createDownloadResumable`, etc. from the
*default* `expo-file-system` export, which SDK 54+ removed (they now throw at runtime).
**We ship our own drop-in `src/lib/useFileSystem.ts` backed by `expo-file-system/legacy`**
(still shipped in SDK 54). Always pass that hook to `<Reader fileSystem={...}>`.
Do **not** import `@epubjs-react-native/expo-file-system`.

## Project layout
- `src/theme/tokens.ts` — design tokens (colors, spacing, type) from the mockup.
- `src/lib/` — `useFileSystem.ts` (FS adapter), `storage.ts` (AsyncStorage + first-run
  seed), `books.ts` (model), `library-store.tsx` (context), `sample-book.ts` (the bundled
  sample EPUB as base64; decoded to disk on first run — regenerate via
  `scripts/make-sample-epub.sh`).
- `src/app/` — Expo Router routes: `(tabs)/` group + `reader/[id].tsx` (+ hidden `profile`).
- `src/components/` — shared UI (`BookCover`, `TabBar`, `icons`, `ui`).

## Design tokens (from `design/Reada.dc.html`)
- Accent green `#1f8a5b` (active), gradient pair `#1f8a5b → #14694a`, imported-cover `#1f5a44`,
  cover progress `#4cd08a`.
- Text `#1c1c1e` primary, `#8a8a8e`/`#a0a0a4` secondary/tertiary, inactive tab `#aeaeb4`.
- Surfaces: white `#fff`, card gray `#f6f6f7`, field `#ededef`, page `#ececee`, dashed border `#d4d4d8`.
- Fonts: **Newsreader** serif for book text/titles/quotes; system sans (-apple-system / SF) for UI.
- Screen title: 34px / weight 800 / letter-spacing -0.5. Reader font: default 19px, range 15–26.
- Reader themes: light `#fff`/`#1c1c1e`, sepia `#f4ecd8`/`#3a2f1e`, dark `#1a1a1c`/`#d4d4d6`.

## Screens (5 + reader overlay)
1. **Reading Now** — avatar→Profile, "Continue Reading" hero card, "Up Next" shelf, green quote card.
2. **Library** — 2-col cover grid; filters All · Books · Audiobooks; progress bar on in-progress covers; clamped titles.
3. **Search** — search field; live results list; "Browse Genres" tile grid when empty.
4. **Add Book** — encouraging serif line + drop zone (tap → file picker) → import progress (same box) → toast banner.
5. **Profile** — full-bleed photo banner (name overlaid, frosted fade), stats, 2025 reading-goal card, outlined Sign Out (inset red glow).
- **Reader** — tap zones (L prev / center toggle chrome / R next), top+bottom frosted chrome that auto-fades after ~3.5s, "aA" type panel (font −/+, Light/Sepia/Dark).

## Conventions
- Per global rule: commit messages carry **no AI attribution**.
- Expo changed a lot by SDK 54 — when unsure of an API, check the versioned docs:
  https://docs.expo.dev/versions/v54.0.0/
