# Tasks

## 1. Gutendex client (`src/lib/gutendex.ts`)
- [x] Define `NetworkBook` = `{ id: string; gutenbergId: number; title: string; author:
      string; epubUrl: string; coverUrl?: string; language?: string }`.
- [x] `searchGutenberg(query: string, signal?: AbortSignal): Promise<NetworkBook[]>` —
      `fetch('https://gutendex.com/books/?search=' + encodeURIComponent(query), { signal })`,
      map `results`, keep only items with an `application/epub+zip` format, set `id =
      'g' + book.id`, reformat author `"Last, First"` → `"First Last"` (fallback `Unknown`),
      take `coverUrl` from `image/jpeg`. Base URL a single module constant.
- [x] Surface failures as a thrown error; let `AbortError` propagate so callers can ignore it.

## 2. Download into library (`src/lib/storage.ts`)
- [x] `downloadEpubIntoLibrary(url, meta: { id; title; author; genre? }, onProgress?:
      (frac: number) => void): Promise<Book>` — `ensureBooksDir`, `createDownloadResumable`
      (from the already-imported `expo-file-system/legacy`) to `${BOOKS_DIR}${meta.id}.epub`,
      progress callback guards `total > 0`, `downloadAsync()`, throw on non-200, return a
      `Book` (genre default `Gutenberg`, `progress: 0`, `addedAt: Date.now()`).

## 3. Store — download (`src/lib/library-store.tsx`)
- [x] Add `downloadBook(net: NetworkBook, onProgress?): Promise<Book>` to the context +
      provider, mirroring `importBook`: call `downloadEpubIntoLibrary`, prepend to `books`,
      `saveBooks`. Export through the memoized `value`.

## 4. Icon (`src/components/icons.tsx`)
- [x] Add `IconDownload` (down arrow into a tray — the inverse of `IconUpload`), matching the
      existing 24×24 stroke-icon style.

## 5. Shared Toast (`src/components/Toast.tsx`)
- [x] Extract the Add screen's notification card into a `Toast` component: props `{ variant:
      'success' | 'error'; title; message; onDismiss; action?: { label; onPress }; autoHideMs?
      }`. Own the spring entrance animation AND a single auto-dismiss timer (default ~2500ms,
      cleared on unmount and on manual ✕). Render badge + title + message + optional action +
      ✕. Accept a `style` for outer positioning.

## 6. Add screen uses shared Toast (`src/app/(tabs)/add.tsx`)
- [x] Replace the inline notification markup/animation with `<Toast …>`; keep its
      above-drop-zone positioning. Success → `Added to your Library` / book title; error →
      `Couldn’t add that book` / message + `Retry` action. Confirm it now auto-dismisses.

## 7. Search screen — network search + two sections (`src/app/(tabs)/search.tsx`)
- [x] Debounced (~400ms) network search effect over the trimmed query (min 2 chars) using
      `searchGutenberg` + `AbortController`; track `netBooks`, `netLoading`, `netError`;
      ignore `AbortError`.
- [x] Render results as two sections: **My Library** (existing local rows) and **From Project
      Gutenberg** (network rows). Show a loading row while fetching and an unobtrusive error
      row on failure.
- [x] Network row: cover thumbnail (`<Image>` from `coverUrl`, neutral placeholder when
      absent), title, author, and a fixed-size `DownloadButton` right-edge control (idle →
      arrow; downloading → progress ring + centered %; done/in-library → plain chevron),
      so the row never shifts between states.
- [x] Download tap → `downloadBook(net, frac => setPct)`; on success show a success `Toast`,
      on error an error `Toast`; clear the row's progress either way.
- [x] Float the `Toast` near the bottom of the screen (above the tab bar). Keep "Browse
      Genres" for the empty-query state (tiles still prefill the query).

## 8. Reliability — timeouts, fallback, logging (`src/lib/gutendex.ts`, `src/lib/log.ts`)
- [x] Add `src/lib/log.ts` — dev-only (`__DEV__`) namespaced `log`/`warn`.
- [x] Make Gutenberg's OPDS search feed the primary source (parse Atom XML → id, title,
      author with the `"<N> downloads"` author-less guard; construct EPUB + cover URLs from
      the id); keep Gutendex JSON as a fallback. Public entry point `searchBooks(query, signal)`.
- [x] Wrap each `fetch` in `withTimeout` (combines the caller `AbortSignal` with an internal
      timeout) so a hung server aborts and falls through / errors instead of spinning forever.
      Distinguish a timeout (fall back) from a caller cancellation (propagate, no fallback).
- [x] Log every network/download step; fall back the network row cover to the placeholder
      on `<Image onError>`.

## 9. Genre tagging + fixed-size download control
- [x] `downloadBook(net, onProgress?, genre?)` passes the genre straight through to
      `downloadEpubIntoLibrary` (which defaults to `Gutenberg` when none). No per-book subject
      lookup / extra request.
- [x] Search passes a genre only when the active query matches a Browse-Genres tile
      (Classics / Romance / Mystery / Horror / Poetry / Adventure); plain title/author
      searches pass none.
- [x] `src/components/DownloadButton.tsx` — fixed 40×40 control with three states (idle arrow
      / progress ring + centered % / plain chevron as a quiet status); Search uses it for every
      network row so states never shift the layout. On completion the ring holds full at 100%
      for `DONE_HOLD_MS` before flipping to the chevron (`pct` takes render precedence over
      `owned`).

## 10. Verify
- [x] `npx tsc --noEmit` passes; `npx expo-doctor` shows no new issues.
- [x] On-device (Expo Go): search a known title (e.g. "sherlock holmes") → network results
      appear under My Library with covers; tap download → progress → book lands in Library
      and Reading Now, cover fills in; the result toast auto-dismisses after ~2.5s; a
      re-search shows that book as "In Library"; the Add-import toast also auto-dismisses now.
      A genre-tile download (e.g. Horror) is tagged with that genre; a plain title/author
      download falls back to the generic "Gutenberg" label (no per-book subject lookup).
      Offline / bad query degrades gracefully (error row, no crash). Confirmed by the owner.
