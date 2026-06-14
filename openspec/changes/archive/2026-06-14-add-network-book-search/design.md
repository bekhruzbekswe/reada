# Design

## Source: Project Gutenberg — OPDS primary, Gutendex fallback

We resolve searches to a small `NetworkBook`: `{ id, gutenbergId, title, author, epubUrl,
coverUrl?, language }`. `id` is `g<gutenbergId>` — a stable, collision-free key (local
imports use `u<timestamp>`), which doubles as the dedupe key and the on-disk filename.
Two sources, tried in order (`searchBooks(query, signal)` in `src/lib/gutendex.ts`):

1. **Primary — Gutenberg's own OPDS search** (`GET
   https://www.gutenberg.org/ebooks/search.opds/?query=<terms>`). This is PG's own
   infrastructure: fast (~1.5s) and reliable. It returns Atom XML, which we parse with
   regex (Expo Go has no DOM parser; the feed is regular). Per entry: the numeric id comes
   from the `…/ebooks/<id>.opds` `<id>`, the title from `<title>`, and the author from
   `<content>` — except author-less works put a `"<N> downloads"` string there, which we
   map to `Unknown`. Navigation entries (Authors / Subjects) lack a numeric `/ebooks/<id>`
   and are skipped. The EPUB and cover URLs are then **constructed** from the id
   (`/ebooks/<id>.epub3.images`, `/cache/epub/<id>/pg<id>.cover.medium.jpg`) — the same
   gutenberg.org URLs the download uses.
2. **Fallback — Gutendex JSON** (`GET https://gutendex.com/books/?search=<terms>`, trailing
   slash required). Cleaner to parse (`formats['application/epub+zip']` →  EPUB,
   `formats['image/jpeg']` → cover; authors `"Last, First"` → `"First Last"`), **but the
   public instance is frequently overloaded** — its own maintainer says "run your own
   server." So it's only used if OPDS fails.

### Why this ordering (the bug it fixes)
The first cut called Gutendex directly with no timeout. When the public `gutendex.com`
hangs (TCP connects, HTTP never returns — observed across every query), the search spun
forever. Talking to gutenberg.org directly removes that third-party point of failure.
Self-hosting Gutendex is possible (open-source Django + Postgres) but it only stores
*metadata* — the EPUBs always come from gutenberg.org — and it needs a real server, so it's
out of scope for an Expo Go app.

## Timeouts + logging (reliability)
- `withTimeout(externalSignal, ms)` combines the caller's `AbortSignal` (cancels a
  superseded query) with an internal timeout (OPDS 10s, Gutendex 6s). Either aborts the
  `fetch`. A **timeout** (internal abort, caller signal not aborted) is treated as a failure
  and falls through to the next source; a **cancellation** (caller aborted) propagates and
  does not fall back. This is what guarantees the spinner always resolves.
- `src/lib/log.ts` provides `log(scope, …)` / `warn(scope, …)`, gated on `__DEV__`. Every
  network/download step logs (`[reada:opds]`, `[reada:gutendex]`, `[reada:search]`,
  `[reada:download]`) with status codes and elapsed ms, so a stall is visible in the Metro
  console.
- Network covers that 404 (some old titles lack `pg<id>.cover.medium.jpg`) fall back to the
  placeholder via the `<Image onError>` handler on the Search row.

## Download into the library

- `downloadEpubIntoLibrary(url, meta, onProgress?)` in `storage.ts`, mirroring
  `copyEpubIntoLibrary`. Uses `expo-file-system/legacy` `createDownloadResumable(url,
  ${BOOKS_DIR}${id}.epub, {}, cb)` then `downloadAsync()`. **Legacy is mandatory** — the
  default `expo-file-system` export removed these on SDK 54+ (see AGENTS.md gotcha);
  `storage.ts` already imports `expo-file-system/legacy`.
- Progress: the callback gives `totalBytesWritten` / `totalBytesExpectedToWrite`. Gutenberg
  usually sends `Content-Length`, but we guard `total > 0` before dividing; when the total
  is unknown no progress fires, so the ring simply sits at 0% until the download completes.
- Non-200 status or a thrown error → reject (and the partial file is cleaned up); the store
  surfaces it as an error toast and no book record is created.
- `downloadBook(net, onProgress?, genre?)` on the store mirrors `importBook`: prepend the new Book,
  `saveBooks`. The downloaded book has its real Gutendex title/author, so the existing
  cover/metadata extractor (which only overwrites the `Imported` author placeholder) leaves
  the metadata intact and just fills in the embedded cover image.

## Genre tagging on download
Genre is set only from how the book was found — deliberately no extra network request:
- The **Search screen** (`onDownload`) checks whether the active query matches a Browse-Genres
  tile (Classics / Romance / Mystery / Horror / Poetry / Adventure); if so it passes that clean
  genre to `downloadBook(net, onProgress?, genre?)`, which forwards it to
  `downloadEpubIntoLibrary`.
- A plain title/author search passes no genre, so storage falls back to the generic
  `Gutenberg` label.
Imports keep their `Imported` genre. We considered deriving a genre from each book's
Gutenberg subjects (per-book OPDS) but dropped it: it's an extra request per download for a
verbose, hit-or-miss label — not justified. The genre is set on the Book record;
cover/metadata extraction (`recordCover`) does not touch it.

## Two-section Search + per-row state

- The **My Library** section is the union (deduped by id) of local title/author/genre text
  matches and any owned book whose id appears in the current Gutenberg results, **minus
  whatever is currently shown in the Gutenberg list** (`netToShow`). The union's second half
  is the genre point: a book can belong to several genres, so when Gutenberg returns an owned
  book for a genre query we surface it in My Library even though its single stored `genre`
  string doesn't contain the term. The subtraction is the "one section" rule: anything in the
  Gutenberg list above (including a freshly downloaded book sitting on its done chevron) is
  not repeated here — both sections derive from the same `ownedAtFetch` snapshot, so a
  download lands in exactly one place and only switches sections on the next search.
- The network list filters against a **snapshot** of what was owned when the results loaded,
  not live ownership: when results arrive we store `ownedAtFetch`, and `netToShow =
  netBooks.filter(n => !ownedAtFetch.has(n.id))`. So books already owned when you searched are
  dropped (they live under My Library), but a book you download *after* the fetch stays put
  (it wasn't in the snapshot) and just settles into its done chevron — it isn't yanked out
  from under you. It drops from the network list on the next search (a new snapshot). This is
  the cheap fix for "don't lose the row I just downloaded." Both filters are O(results) over
  ≤24 items — negligible.
- Network search runs in a debounced effect (~400ms) with an `AbortController`; the previous
  request is aborted when the query changes or the screen unmounts. Aborted requests are
  ignored (not errors).
- Per-row download state is `Record<id, pct>` on the screen; absence = idle. Whether a book
  is already on the shelf is derived from the store's `books` (`books.some(b => b.id ===
  net.id)`), so it stays correct across screens without extra state.
- Row right-edge control is a fixed 40×40 `DownloadButton` so states never shift the row
  layout: **idle** → tappable circle with a download arrow · **downloading** → progress ring
  (SVG arc from the real %) with the percentage centered · **done** → a plain chevron (no
  background, sized/coloured to match the My Library row chevron). On completion the ring is
  held full at 100% for a beat (`DONE_HOLD_MS` ≈ 1s), then cross-fades (opacity only, no
  motion — vestibular-safe) to the done chevron in place. The row stays put until the next
  search.

## Shared Toast

- `src/components/Toast.tsx` owns the notification card (badge, title, message, optional
  action, ✕), the spring entrance, **and a single auto-dismiss timer** (default ~2500ms,
  cleared on unmount / manual close). Props: `{ variant, title, message, onDismiss, action?,
  autoHideMs? }`.
- The parent positions it (absolute wrapper): Add anchors it above the drop zone (as today);
  Search floats it near the bottom above the tab bar. Extracting it is what makes "both
  toasts auto-dismiss" a single behavior rather than two copies that can drift.

## Alternatives considered

- **Open Library / Internet Archive**: great metadata, but ~8% of results are actually
  free-downloadable (`ebook_access: public`); the rest are borrow-only/no-ebook. Showing
  undownloadable books in a download-first reader is a dead end → dropped.
- **Library lending (Libby/OverDrive)**: real APIs, but gated behind a B2B partner approval
  and no longer return a downloadable EPUB via the API → not viable for a personal app.
