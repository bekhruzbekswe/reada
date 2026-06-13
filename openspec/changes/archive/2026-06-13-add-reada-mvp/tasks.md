# Tasks — Reada MVP

## 0. Setup (done)
- [x] Scaffold Expo SDK 54 app (Expo Router, TS) — pinned to 54 for Expo Go compatibility
- [x] Install reader stack (epubjs-react-native/core, react-native-webview), storage,
      document-picker, blur, Newsreader font
- [x] OpenSpec init + project brief (AGENTS.md, config context)
- [x] Copy design bundle into `design/`

## 1. Foundation
- [x] `src/theme/tokens.ts` — colors, spacing, type from the mockup
- [x] Load Newsreader font (root layout)
- [x] `src/lib/books.ts` — `Book` type + cover-color helper
- [x] `src/lib/storage.ts` — AsyncStorage CRUD + seed-on-first-run
- [x] `src/lib/useFileSystem.ts` — drop-in adapter over `expo-file-system/legacy`
- [x] `src/lib/library-store.tsx` — React context/hook exposing books + actions
- [x] Generate a tiny valid sample `.epub` (base64 module + scripts/make-sample-epub.sh)
- [x] `BookCover` component (typographic placeholder)

## 2. Vertical slice (prove EPUB reading in Expo Go)
- [x] Library screen — 2-col grid, filters, progress bars, clamped titles
- [x] Reader route — epub.js Reader + custom chrome, tap zones, auto-fade, type panel
      (font −/+, Light/Sepia/Dark), progress + persistence
- [x] Add Book screen — drop zone → `expo-document-picker` (.epub) → copy → add → toast

## 3. Remaining screens + polish
- [x] Reading Now — continue card, Up Next shelf, quote card, avatar→Profile
- [x] Search — field, live results, Browse Genres grid
- [x] Profile — full-bleed banner (+ fade), real stats, goal card, Sign Out
- [x] Custom frosted tab bar with exact icons; pixel polish vs mockup

## 4. Verify
- [x] `tsc --noEmit` clean
- [x] `npx expo export --platform ios` bundles with no errors (1571 modules on SDK 54)
- [x] README: how to run in Expo Go on iOS
- [x] On-device smoke test in Expo Go (owner confirmed — reading, import, themes work)
