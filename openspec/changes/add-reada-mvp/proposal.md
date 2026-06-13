# Change: Reada MVP

## Why
Reada is a personal, Apple Books–inspired **EPUB reader**. The design was mocked in
Claude Design and handed off (`design/Reada.dc.html`, `design/design-chat.md`). This
change implements that design as a real Expo app that runs in **Expo Go** on iPhone.

## What changes
- Scaffold an Expo SDK 54 app (Expo Router, TypeScript) — done.
- Add an **EPUB reading** capability (reflowable text, font sizing, Light/Sepia/Dark)
  via `@epubjs-react-native/core` with a custom Expo-Go-safe file-system adapter.
- Add a **library** capability: persisted on-device list of books, cover grid,
  Reading-Now home, and search/browse.
- Add an **import** capability: pick an `.epub` from the device, copy it into app
  storage, add it to the library.
- Add a **profile** capability: photo banner, reading stats, reading goal, sign-out.

## Non-goals (v1)
- No PDF or Word reading. Reflow needs EPUB; users convert on desktop (Calibre).
- No on-device format conversion (heavy desktop engines; out of scope).
- No accounts/sync/backend. Everything is local to the device.
- No audiobooks yet (the Library shows the filter chip, but it's inert).

## Decisions
See `design.md`. Key ones: EPUB-only; reader engine is WebView-based epub.js (Expo
Go safe); we ship our own `useFileSystem` because the library's adapter is broken on
SDK 54; state persists in AsyncStorage; one tiny sample EPUB ships bundled.

## Rollout
Vertical slice first — Library + Reader + Import end-to-end (prove real EPUB reading
in Expo Go), then Reading Now / Search / Profile and pixel polish.
