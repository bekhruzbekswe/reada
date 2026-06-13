# Tasks

## 1. Model
- [x] Add `finishedAt?: number` to `Book` (`src/lib/books.ts`).
- [x] Add shared `isFinished(book)` / `isReading(book)` helpers + `FINISH_PCT` constant.

## 2. Library store
- [x] `setProgress`: clamp `0–100`, set `finishedAt` at ≥ `FINISH_PCT`, persist only on change.
- [x] Add `markFinished(id)`: progress → 100, stamp `finishedAt` (idempotent).
- [x] Expose `markFinished` on the context value.

## 3. Reader — saving
- [x] Remove the `progress > 1 ? …` re-scale; use the whole-book percent directly.
- [x] Save the exact CFI on every relocation (decoupled from percent) for page-accurate resume.
- [x] Update percent only when `totalLocations > 0`; preserve stored percent otherwise.
- [x] Wire `<Reader onFinish>` → `markFinished(id)`.

## 4. Reader — location table (the real fix for "nothing saves on big books")
- [x] Cache the table: `onLocationsReady` → `saveLocations(id, …)` (`src/lib/storage.ts`).
- [x] Load it before mounting `<Reader>`; pass via `initialLocations` so opens skip generation.
- [x] Clear the cache on book delete (`deleteLocations` in the library store).

## 5. Reader — restore + cold-open gating
- [x] Restore the saved CFI *after* font/theme reflow (re-issue `goToLocation` ≈250/700/1150ms).
- [x] Enable saving only once BOTH the resume snap AND the index are ready (`finishRestore`),
      with a 30 s anti-stuck backstop; ignore transient relocations until then.
- [x] Cold open (cache miss): cover the page with "Preparing book…" until the index generates,
      so first-read page turns aren't lost while navigation is starved.

## 6. Profile
- [x] Compute Finished / Reading from `isFinished` / `isReading`.

## 7. Verify
- [x] `npx tsc --noEmit` passes.
- [x] On-device (Expo Go): warm opens save every page turn and resume exactly; confirmed via
      logging then logs removed. Remaining edge — first-ever open of a book — handled by the
      "Preparing book…" cover.
