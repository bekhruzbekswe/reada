# Design & technical decisions — Reada MVP

## Platform
- Expo SDK 54 (RN 0.81, React 19), Expo Router file-based routing, TypeScript.
  Pinned to SDK 54 because that is the SDK the App Store Expo Go runs.
- **Must run in Expo Go.** No custom native code, no dev-build-only config plugins.

## Why EPUB only
EPUB is reflowable: text re-lays-out to font size, line spacing, margins, alignment,
and theme — the actual "Apple Books" experience (Apple Books is itself EPUB-based).
PDF is fixed-layout (zoom/pan only; no real font resize or theming). EPUB is also far
lighter (~1–2 MB/novel vs 10–50 MB PDF). Kindle's AZW3/KF8 is essentially EPUB with
Amazon DRM — proprietary, so we use open EPUB instead.

Conversion: DOCX→EPUB is clean (Calibre/Pandoc); PDF→EPUB is lossy and best done on
desktop (Calibre). On-device conversion is out of scope.

## Reader engine
`@epubjs-react-native/core` renders epub.js inside `react-native-webview`. Being
WebView-based, it works in Expo Go. We draw our own chrome over it (top bar, bottom
progress, "aA" type panel) to match the design and call the `useReader()` API
(`changeFontSize`, `changeTheme`, `goNext`, `goPrevious`, location callbacks).

### File-system adapter (gotcha)
`@epubjs-react-native/expo-file-system` (v1.1.4) imports `readAsStringAsync`,
`documentDirectory`, `createDownloadResumable`, etc. from the **default**
`expo-file-system` export. SDK 54+ removed those from the default export (they throw
at runtime). So we ship `src/lib/useFileSystem.ts` — the same shape the core expects,
but backed by `expo-file-system/legacy` (still shipped in SDK 54).

## Storage & data
- Books are stored in **AsyncStorage** as a JSON array (`Book[]`).
- Imported `.epub` files are copied into the app's document directory so they persist
  and are owned by the app.
- A bundled sample EPUB seeds the library on first run.
- `Book` carries reading progress (location CFI + percent) so "Continue Reading" works.

## Covers
Real EPUBs may not expose a cover easily through epub.js in v1, so covers are rendered
as **typographic placeholders** (solid color + serif title), matching the design.
A deterministic color is derived from the book id. Real cover extraction is a follow-up.

## Navigation
Expo Router: a `(tabs)` group (Reading Now / Library / Search / Add Book) with a custom
frosted tab bar; the Reader is a full-screen route presented over everything; Profile is
pushed from the Reading-Now avatar.
