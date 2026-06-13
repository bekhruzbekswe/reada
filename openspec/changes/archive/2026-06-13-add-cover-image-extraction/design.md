## Context

`@epubjs-react-native/core` already does the hard part. In its WebView template, once a
book renders it calls `book.coverUrl()`, runs the blob through `FileReader.readAsDataURL`,
and posts `{ type: 'meta', metadata: { cover, author, title, publisher, ... } }` back to
RN. That populates the reader context's `meta` state, readable via `useReader().getMeta()`
(`{ cover, author, title, description, language, publisher, rights }`). `cover` is a
base64 data URL, or `''` / `undefined` when the EPUB has no cover. So we don't parse the
zip or OPF ourselves — we just capture and persist what the engine surfaces. This keeps us
inside the existing WebView and adds no native code (Expo Go constraint holds).

The catch: meta is only produced while a `<Reader>` for that book is mounted and loaded.
That shapes the whole design — to get covers for books the user hasn't opened, we mount a
throwaway reader off-screen.

## Goals / Non-Goals

- **Goals:** real covers in the grid; covers at import time *and* backfilled for existing
  books; real title/author from EPUB metadata at import; no new dependency; no layout shift
  when falling back to the placeholder.
- **Non-goals:** editing covers/metadata by hand; remote cover lookup; parsing the EPUB zip
  ourselves; changing the placeholder design; cover for audiobooks (none exist in v1).

## Decisions

### Reuse the engine's extraction, three capture points
1. **Import (`add.tsx`):** the new book has no cover → it enters the pending-cover set →
   the root extractor picks it up within seconds. The import flow itself stays fast; the
   cover and real title/author land shortly after the "Added" toast.
2. **Root backfill (`CoverExtractor` in `_layout.tsx`):** the single source of truth for
   "books that still need a cover". It renders an off-screen `<ReaderProvider><Reader>` for
   **one** pending book at a time, reads `getMeta()`, persists, advances. Idle (renders
   nothing) once every book is `coverChecked`.
3. **Opportunistic on open (`reader/[id].tsx`):** the reader already holds `getMeta()`. An
   effect keyed on `getMeta` persists a cover the moment one appears for a book we haven't
   saved — free, no second WebView. Belt-and-suspenders with the root extractor.

All three persist through the same store path, so there's one place that writes a cover.

### `coverChecked` to bound the work
A book is eligible for extraction when `!coverUri && !coverChecked`. The extractor sets
`coverChecked: true` once it has seen the book's meta (cover found or not), and on its
per-book timeout. Without this flag, a legitimately cover-less EPUB would spin up a hidden
reader on every launch forever.

### Persist bytes to disk, not AsyncStorage
The cover data URL can be hundreds of KB to a few MB. We decode the base64 and write it to
`${BOOKS_DIR}{id}.cover.<ext>` (ext from the data URL's mime: jpeg→jpg, png, gif, webp,
svg+xml→svg; default jpg). AsyncStorage stores only the small `coverUri`. The file is
removed alongside the EPUB on delete. `expo-image` renders `file://` covers and caches them.

### Off-screen reader, not zero-size
The hidden `<Reader>` needs a real viewport to render a section and trigger the cover read,
so it gets a small real size inside a wrapper that is `position:absolute`, far off-screen
(`left: -10000`), `opacity: 0`, `pointerEvents: 'none'`. A per-book timeout (~15s) guarantees
the queue advances even if a book never reports meta (corrupt EPUB), marking it cover-checked.

### Metadata upgrade only at import, only placeholders
The import path upgrades `title` (when the EPUB declares one) and `author` (when currently
the `'Imported'` placeholder). The on-open and backfill paths only ever set the cover — they
must not rewrite a title the user is already looking at. `genre` is left untouched (EPUBs
don't carry a reliable shelf genre).

## Risks / Trade-offs

- **Hidden WebViews on first launch after upgrade.** Existing libraries backfill one book at
  a time; serialized + `coverChecked`-gated keeps it bounded and one-shot. Acceptable for a
  personal library of a handful of books.
- **`getMeta()` reactivity.** `getMeta`'s identity changes when `meta` state changes (its dep
  array is `[state.meta]`), so an effect keyed on `getMeta` re-runs when meta arrives — no
  polling needed.
- **Large covers.** Mitigated by storing on disk + `expo-image` caching; we don't resize
  (covers are display-sized already and the grid is small).

## Migration

Additive: new optional `Book` fields default to undefined; books load unchanged and the
backfill fills covers in over the next launch(es). No data migration. The sample book is
treated like any other — extracted if it has a cover, otherwise placeholder + cover-checked.
