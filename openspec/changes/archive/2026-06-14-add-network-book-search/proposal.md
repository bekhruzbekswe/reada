## Why

Today Reada can only read books you already own and side-load as `.epub`. Search just
filters the local library. For a reader to feel alive it needs a way to *find* new books
and get them onto the shelf in one tap — without leaving the app or hunting for files.

There is a large, free, **legal** source of EPUBs that fits our Expo Go constraint
perfectly: **Project Gutenberg** (~75k public-domain books). We search it over plain
`fetch` (no native modules) using **Gutenberg's own OPDS search feed** on gutenberg.org as
the primary source — fast and reliable since it's PG's own infrastructure — with the
third-party **Gutendex** JSON API as a fallback (its public instance is often overloaded).
Each result resolves to a direct EPUB download URL and a cover. We deliberately picked
Project Gutenberg alone: of the alternatives, Open Library mostly returns books that can't
actually be downloaded for free (borrow-only), and surfacing a book we can't deliver is a
dead end. If we show it, we can download it.

## What Changes

- **Network search on the Search screen.** Typing a query now searches Project Gutenberg
  (Gutenberg's OPDS feed, with a Gutendex fallback; debounced, with a request timeout so a
  slow server surfaces an error instead of an infinite spinner) in addition to the local
  library. Results render in **two sections**:
  **My Library** (local matches, unchanged behavior — tap to read) and **From Project
  Gutenberg** (network results, each with a **download** button).
- **One-tap download into the library.** Tapping a network result's download button
  downloads its EPUB into app storage and adds it to the library (same place imports land).
  The control is a fixed-size circle that never shifts the row: download arrow → progress
  ring with the percentage centered (held full at 100% briefly) → a plain chevron (quiet
  status) when done. The book then
  flows through the existing cover/metadata extraction like any import.
- **Genre from the browsed category.** A book downloaded while browsing a genre tile
  (Classics / Romance / Mystery / Horror / Poetry / Adventure) is tagged with that genre;
  a plain title/author search adds no genre (falls back to a generic label). No extra
  network request.
- **Owned books don't clutter the Gutenberg list.** Books already on the shelf when a search
  loads are dropped from the Gutenberg section (they appear under My Library instead). A book
  you download stays put in the list — settling into a done chevron rather than vanishing
  under you — and only drops out on the next search.
- **Auto-dismissing notifications (both screens).** A success/error toast confirms each
  download, reusing the Add screen's notification visual. Both the new download toast **and**
  the existing Add-import toast now **auto-dismiss after ~2.5s** (today the import toast
  stays until you tap ✕). The ✕ still dismisses immediately. This is extracted into one
  shared `Toast` component so both screens behave identically.

## Capabilities

### New Capabilities
- `discover`: search Project Gutenberg from the Search screen and download a found book
  into the library in one tap, with inline progress, an already-in-library state, and an
  auto-dismissing result toast.

### Modified Capabilities
- `import`: the import-confirmation notification now auto-dismisses after a few seconds
  (and is the same shared `Toast` component used by download), instead of staying until
  manually closed.

## Impact

- New code: `src/lib/gutendex.ts` (Gutenberg OPDS + Gutendex-fallback search client,
  timeouts, `NetworkBook` type), `src/lib/log.ts` (dev-only namespaced logging),
  `src/components/Toast.tsx` (shared auto-dismissing notification),
  `src/components/DownloadButton.tsx` (fixed-size, three-state download control),
  `IconDownload` in `src/components/icons.tsx`.
- Changed: `src/lib/storage.ts` (`downloadEpubIntoLibrary` via
  `expo-file-system/legacy` `createDownloadResumable`), `src/lib/library-store.tsx`
  (`downloadBook`), `src/app/(tabs)/search.tsx` (network search, two sections, download
  buttons, toast), `src/app/(tabs)/add.tsx` (use shared `Toast`).
- Network: outbound HTTPS to `gutendex.com` and `gutenberg.org` only. No API key, no auth.
  Plain `fetch` + file download — **no new dependency, Expo Go–safe** (no native modules).
- Legality: Project Gutenberg content is public domain; redistribution/download is allowed.
- Non-goals: no Open Library / library-lending (Libby/OverDrive) integration; no accounts;
  no full-text or genre-faceted network browse (the existing "Browse Genres" tiles just
  prefill the query).
