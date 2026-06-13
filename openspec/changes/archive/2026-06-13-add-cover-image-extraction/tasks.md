# Tasks

## 1. Model
- [x] Add `coverUri?: string` and `coverChecked?: boolean` to `Book` (`src/lib/books.ts`),
      documenting that `coverChecked` means extraction was attempted.

## 2. Storage (`src/lib/storage.ts`)
- [x] Add `writeCoverImage(id, dataUrl)`: parse `data:image/<type>;base64,<…>`, map mime →
      extension (jpeg→jpg, png, gif, webp, svg+xml→svg, default jpg), write to
      `${BOOKS_DIR}{id}.cover.<ext>`, return the `file://` uri (or `null` for a non-image /
      empty data URL).
- [x] Extend `deleteBookFile` to remove the cover file too.

## 3. Library store (`src/lib/library-store.tsx`)
- [x] Consolidated into one `recordCover(id, dataUrl, meta?)`: writes the file via
      `writeCoverImage`, sets `coverUri` (when written) + `coverChecked: true`, and — when
      `meta` is given and the book still has the `Imported` author placeholder (the fresh-import
      cue) — upgrades title + author from the EPUB. Persists only on change. Used by both the
      extractor and the reader. (Replaces the planned separate
      `setCoverFromDataUrl`/`markCoverChecked`/`applyImportedMeta`.)
- [x] Expose `pendingCoverBook` selector (first book where `!coverUri && !coverChecked`).

## 4. Hidden extractor (`src/components/CoverExtractor.tsx`)
- [x] Renders nothing when there is no pending-cover book.
- [x] For the pending book, mounts an off-screen `<ReaderProvider key={id}><Reader …/>`
      (real 120×180 size, `position:absolute`, `left:-10000`, `opacity:0`, `pointerEvents:none`).
- [x] On meta available (effect keyed on `getMeta`), persists cover + metadata via
      `recordCover`; if no usable meta, the timeout marks it checked. Advances via `pendingCoverBook`.
- [x] Per-book 15s timeout → `recordCover(id, null)` so the queue never stalls on a bad EPUB.

## 5. Import (`src/app/(tabs)/add.tsx`)
- [x] No change needed: a freshly imported book has no cover and the `Imported` author
      placeholder, so it flows through `pendingCoverBook` → the root extractor (cover +
      title/author upgrade) automatically. The toast still fires on copy; the cover/title fill
      in shortly after.

## 6. Reader — opportunistic capture (`src/app/reader/[id].tsx`)
- [x] Pull `getMeta` from `useReader()`; in an effect keyed on `getMeta`, when the open book
      has no `coverUri` and `getMeta().cover` is a data URL, call `recordCover` (cover only —
      no metadata rewrite mid-read).

## 7. Render (`src/components/BookCover.tsx`)
- [x] When `book.coverUri` is set, render the image with `expo-image` filling the cover
      (`absoluteFill`, `contentFit:cover`, same size/radius/shadow), keeping the progress overlay.
- [x] Otherwise render the existing typographic placeholder unchanged (shared `progressBar`).

## 8. Wire-up (`src/app/_layout.tsx`)
- [x] Mount `<CoverExtractor />` inside `LibraryProvider`, as a sibling of the navigator.

## 9. Verify
- [x] `npx tsc --noEmit` passes.
- [x] On-device (Expo Go): import an EPUB with a cover → cover + **real title and author**
      appear in the grid without opening it. Confirmed by the owner.
