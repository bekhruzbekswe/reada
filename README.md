# Reada

A minimalist, Apple Books–inspired **EPUB reader**, built with Expo (**SDK 54**) and
designed to run in **Expo Go** during development. iOS-first, cross-platform.

> Pinned to **SDK 54** because that's the version the App Store **Expo Go** currently
> runs. Don't upgrade to SDK 55/56 until Expo Go supports it, or the app won't open
> on your phone. (`npx expo-doctor` checks alignment.)

> Why EPUB and not PDF? EPUB is *reflowable* — text re-lays-out to your font size,
> line spacing, and theme (light / sepia / dark), which is the real "Apple Books"
> reading experience. PDF is fixed-layout (zoom/pan only) and is intentionally not
> supported. Convert PDF/Word to EPUB on desktop with [Calibre](https://calibre-ebook.com)
> first, then import the EPUB.

## Run it in Expo Go (iOS)

1. Install **Expo Go** from the App Store on your iPhone.
2. In this folder:
   ```bash
   npm install        # first time only
   npx expo start
   ```
3. Scan the QR code in the terminal with the iPhone Camera app → it opens in Expo Go.
   (Phone and computer must be on the same Wi‑Fi. If that fails, run
   `npx expo start --tunnel`.)

Android works too (scan the QR with the Expo Go app). Web is `npx expo start --web`.

## Using the app

- The library starts with one bundled sample book (Moby-Dick) so you can read immediately.
- **Add Book** tab → tap the drop zone → pick an `.epub` from Files/iCloud. It's copied
  into the app and added to your library.
- Tap any book to read. In the reader: tap **left/right** edges to turn pages, tap the
  **center** to toggle the bars, and tap **aA** for font size + Light/Sepia/Dark. The
  bars auto-hide after a few seconds; your place and display settings are remembered.

### Getting books in
- Already have EPUBs? Import them directly.
- Have PDFs or Word docs? Convert them to EPUB on your Mac with **Calibre** (free):
  add the file → *Convert books* → output format **EPUB** → save, then import.

## Project structure

```
src/
  app/                 Expo Router routes
    (tabs)/            Reading Now · Library · Search · Add Book (+ Profile, hidden)
    reader/[id].tsx    the reading view (epub.js in a WebView + custom chrome)
  components/          BookCover, TabBar, icons, ui
  lib/                 books model, AsyncStorage, library store, sample EPUB,
                       useFileSystem (the EPUB file-system adapter)
  theme/tokens.ts      design tokens (colors, type, spacing)
design/                the original mockup + design chat (source of truth)
openspec/              specs / change proposals (spec-driven workflow)
scripts/make-sample-epub.sh   regenerates the bundled sample EPUB
```

## How this project is built (for future sessions)

- Read **AGENTS.md** first — it's the project brief (stack, the Expo Go constraint,
  the EPUB reader gotcha, design tokens, screen list).
- We use **OpenSpec** (`openspec/`). The current change is `add-reada-mvp`. Run
  `npx openspec list` / `npx openspec show add-reada-mvp` to see specs and tasks.

## Notes / known follow-ups

- Covers are typographic placeholders (deterministic color + serif title); real
  cover-image extraction from EPUB metadata is a follow-up.
- Profile photo is a placeholder banner (no photo picker yet).
- `Audiobooks` filter is present but inert (no audiobook support in v1).
- All fonts weights of Newsreader are bundled today; could be trimmed to the 5 used.
