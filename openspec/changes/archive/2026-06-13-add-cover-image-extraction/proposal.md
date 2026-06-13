## Why

Library, Reading Now, and Search show a typographic placeholder for every book
(`BookCover.tsx` — solid color + serif title), which is the opposite of the Apple
Books shelf the design is going for. The reader engine (`@epubjs-react-native/core`)
**already extracts the real cover** — on load it reads `book.coverUrl()`, converts it
to a base64 data URL, and posts it back as `meta.cover` (alongside the real
`title` / `author` / `publisher`) — and we currently throw all of it away. Import also
fakes metadata: title is derived from the filename and author is hard-coded to
`'Imported'`. So real covers (and real titles/authors) are essentially free; we just
need to capture and persist what the engine gives us.

## What Changes

- **Model:** add `coverUri?: string` (a `file://` path to the saved cover image) and
  `coverChecked?: boolean` (extraction has been attempted — stops endless retries on
  books that genuinely have no cover) to `Book`.
- **Capture at import:** after copying the EPUB, briefly mount a hidden, off-screen
  `<Reader>` to read `getMeta()`, then persist the cover image to disk and upgrade the
  placeholder `title` / `author` with the EPUB's real metadata. Covers appear in the
  grid without the user opening the book.
- **Backfill:** a hidden extractor at the app root processes any book still missing a
  cover (the bundled sample, anything imported before this change), one at a time, so
  existing libraries fill in on next launch without re-importing.
- **Opportunistic capture on open:** the reader screen already has `getMeta()`; when a
  book it's reading has a cover we haven't saved yet, persist it (free — no extra WebView).
- **Persistence:** cover bytes are written to `${BOOKS_DIR}{id}.cover.<ext>` (kept out of
  AsyncStorage, which holds only the small `coverUri` string); the file is deleted with
  the book.
- **Rendering:** `BookCover` renders the real image (via `expo-image`, already a
  dependency) with the same rounded corners / shadow / progress overlay when `coverUri`
  is set, and falls back to today's typographic placeholder otherwise.

No new dependency and no change to the Expo Go constraint — all extraction happens inside
the WebView the reader already uses.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `import`: import now extracts and persists the EPUB cover image and replaces the
  placeholder title/author with the EPUB's real metadata.
- `library`: book covers across Library / Reading Now / Search show the real EPUB cover
  image when available (falling back to the typographic placeholder), and existing books
  are backfilled.

## Impact

- Code: `src/lib/books.ts` (model + helpers), `src/lib/storage.ts` (write/delete cover
  file), `src/lib/library-store.tsx` (cover/metadata setters + pending-cover selector),
  `src/components/BookCover.tsx` (image vs placeholder), `src/app/(tabs)/add.tsx` (kick
  off extraction), `src/app/reader/[id].tsx` (opportunistic capture), new
  `src/components/CoverExtractor.tsx` (hidden off-screen reader), `src/app/_layout.tsx`
  (mount the extractor).
- Storage: one extra file per book on disk; two new optional `Book` fields in AsyncStorage.
- Dependencies: none added. Still Expo Go–safe (no native modules).
