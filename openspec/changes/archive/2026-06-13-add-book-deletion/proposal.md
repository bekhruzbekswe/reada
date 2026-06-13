## Why

The Library can import books but there is no way to remove one. A personal shelf you can
only add to fills up with test imports, finished books, and mistakes. There is already a
`removeBook(id)` in the store (it deletes the EPUB file, the cover file, and the cached
locations table), but nothing in the UI ever calls it. We need an iOS-Books-style way to
select and delete books — with a confirmation that feels like the rest of Reada, not a
stock system alert.

## What Changes

- **Selection mode (Library only):** long-pressing any cover enters a multi-select mode —
  the long-pressed book becomes selected and the others start unselected, exactly like the
  iOS Home/Books grids. In selection mode, tapping a cover toggles its selection (instead
  of opening the reader); a check badge marks selected covers. A **Cancel** control in the
  title row exits selection mode.
- **Trash affordance:** a red trash button appears at the right end of the filter row
  (same line as the All · Books · Audiobooks chips) while in selection mode. It is disabled
  until at least one book is selected. Tapping it asks for confirmation.
- **Styled confirmation (always):** a custom in-app dialog — dimmed backdrop, centered
  card, **Newsreader** serif heading, warm honest copy, a neutral **Keep** button and a
  destructive red **Delete** button. Confirmation is required for every delete, single or
  many. Cancelling leaves the selection untouched.
- **Complete data removal:** confirming deletes, for each selected book, the EPUB file and
  cover image on disk, the per-book locations table, and the book record in AsyncStorage —
  in one batched store update. The other screens (Reading Now's "Continue Reading", Search)
  update automatically because they derive from the same `books` state.
- **New batch store method** `removeBooks(ids)` (one state update + one save, file/locations
  cleanup per id), a reusable `ConfirmDialog`, and an `IconTrash`.

This is UI + a thin store/storage seam. No new dependency and no Expo Go impact — `Modal`,
`Pressable` `onLongPress`, and `expo-haptics` are all already available.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `library`: the Library gains long-press multi-select, a trash affordance on the filter
  row, an always-on styled confirmation dialog, and complete on-device removal of a deleted
  book's files, locations cache, and record.

## Impact

- Code: `src/lib/library-store.tsx` (add `removeBooks`), `src/components/icons.tsx`
  (`IconTrash`), `src/components/ui.tsx` (or new file — `ConfirmDialog`),
  `src/app/(tabs)/library.tsx` (selection state, long-press, toggle, trash button, header
  Cancel, dialog wiring). `removeBook`/`deleteBookFile`/`deleteLocations` already exist and
  are reused.
- Storage: no new keys or files. Deletes remove existing per-book artifacts. Note: deleting
  every book leaves an empty list persisted, which does **not** re-seed the sample (the
  first-run seed only fires when nothing has ever been stored) — deletion is honored.
- Dependencies: none added. Still Expo Go–safe (no native modules).
