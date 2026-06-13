# Change: Fix whole-book progress tracking

## Why
The UI shows reading progress (a line under each library cover, a bar next to the
Continue-Reading book) and a "Finished" count on Profile, but the underlying tracking
is broken, so progress never reflects reality:

- **Saved progress is corrupted.** `onLocationChange` from `@epubjs-react-native/core`
  already reports a **whole-book** percentage as an integer `0–100`, but the reader
  re-scales it with `progress > 1 ? progress : progress * 100`. At exactly 1% this saves
  `100`, instantly marking a book finished.
- **Progress is wiped on open.** epub.js generates its location table asynchronously
  (`book.locations.generate(...)`). Until it finishes, `totalLocations === 0` and every
  relocation reports `progress = 0`. Reopening a resumed book fires a relocation before
  the table is ready and overwrites the real progress with 0.
- **"Finished" never lands reliably.** Via relocation the percentage floors at ~99 and
  never reaches 100, so reaching the end isn't captured as finished.

## What changes
- **Reader (save):** trust the library's whole-book `progress` (no re-scale); capture the
  exact CFI on every page turn (valid even before locations generate); only update the
  *percent* once locations exist (`totalLocations > 0`) so a resumed book is never clobbered;
  persist on a light debounce plus a flush-on-leave; treat the end-of-book signal
  (`onFinish`) as finished.
- **Reader (restore):** restore the saved CFI *after* the custom font + theme have reflowed
  the text, by re-issuing `goToLocation(cfi)` once the layout has settled (covered by a brief
  themed overlay so there's no visible snap). This fixes resuming a page or two behind — a
  documented epub.js bug: a CFI displayed before styles/fonts load paginates under the wrong
  metrics. (Saving more often never helped because the *save* was already exact; the
  *restore* was landing short.)
- **Reader (location index):** cache epub.js's whole-book location table per book
  (`onLocationsReady` → AsyncStorage) and feed it back via `initialLocations` so opens skip
  the slow generation that was starving page navigation (see Root cause). On a cold open
  (no cache yet) the page is covered with "Preparing book…" until the index is built, so
  first-read page turns aren't silently lost.
- **Model:** add a sticky `finishedAt?` timestamp to `Book`. Once a book is finished it
  stays finished (re-reading from the start doesn't un-finish it).
- **Library store:** `setProgress` clamps to `0–100`, sets `finishedAt` at ≥99%, and
  persists only when a value actually changed; new `markFinished` for the end signal.
- **Profile:** derive Finished / Reading counts via shared `isFinished` / `isReading`
  helpers (`finishedAt` set, or progress ≥ 99 for books saved before this change).

No UI/layout change: the progress lines (Library cover, Reading Now) and the Profile
stats card already match the design — they were being fed bad data.

## Non-goals
- No page-count or time-left estimation changes (the existing `progressLabel` stays).
- No backend/sync. Progress remains local in AsyncStorage.

## Root cause (found via on-device logging)
On large books the saved position was frozen because **page turns never produced a
relocation event**: epub.js's `book.locations.generate()` (a full pass that loads every
chapter) never finished and starved navigation — `rendition.next()` became a no-op, so
`onLocationChange` never fired and nothing saved. The 4-page sample worked only because its
generation finished instantly. Fix: **generate the location table once, cache it
(`onLocationsReady` → AsyncStorage), and feed it back via `initialLocations`** so later opens
skip generation entirely; navigation (and saving) then works immediately.

## Decisions
- **Whole-book, not per-chapter.** Progress is `book.locations.percentageFromCfi(cfi)`
  across the entire book, which is exactly what `onLocationChange` already provides.
- **Restore after reflow, not before.** Per epub.js issues #32 / #691 / #895, a CFI shown
  before styles/fonts settle lands a page or two early; the fix everyone converges on is to
  re-navigate to the CFI once layout is stable. We do it twice (≈250 ms / 650 ms) to ride
  out variable web-font application time, hidden behind a themed cover.
- **`finishedAt` is sticky.** A finished book should keep counting toward the goal even
  if the reader scrolls back, so finished state is a timestamp, not a live threshold.
- **Page-accurate resume over write-minimisation.** The resume CFI is saved on every page
  turn (debounced ~1.2s, coalescing bursts, flushed on leave) rather than only on whole-
  percent changes, so long books resume on the exact page. The store still dedupes by
  actual field change, so idle/no-move never writes.
