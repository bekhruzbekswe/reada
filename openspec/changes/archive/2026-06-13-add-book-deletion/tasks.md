# Tasks

## 1. Store — batch delete (`src/lib/library-store.tsx`)
- [x] Add `removeBooks(ids: string[]): Promise<void>` to `LibraryContextValue` and the
      provider: for each id, resolve the book and fire `deleteBookFile(book)` +
      `deleteLocations(id)` (fire-and-forget, like `removeBook`), then a single
      `setBooks(prev => prev.filter(b => !idSet.has(b.id)))` followed by one `saveBooks(next)`.
- [x] Export it through the context `value`/memo deps. Keep `removeBook` for single-id use.

## 2. Icon (`src/components/icons.tsx`)
- [x] Add `IconTrash` (lid + can + two vertical lines), matching the existing stroke-icon
      style (24×24 viewBox, `strokeLinecap/Linejoin="round"`, configurable size/color/width).

## 3. Confirmation dialog (`src/components/ui.tsx`)
- [x] Add a reusable `ConfirmDialog` on RN `<Modal transparent animationType="fade">`:
      dimmed backdrop (tap to cancel), centered rounded card, **Newsreader** serif title,
      sans body, neutral **Keep** button + destructive red **Delete** button
      (`Colors.signoutText`). Props: `visible`, `title`, `message`, `confirmLabel`,
      `destructive?`, `onConfirm`, `onCancel`.
- [x] Style it from tokens (radii, colors, fonts) so it reads as part of Reada.

## 4. Library selection mode (`src/app/(tabs)/library.tsx`)
- [x] Add `selected: Set<string> | null` state (`null` = normal, Set = selection mode).
- [x] Cover `onLongPress` → enter selection mode with just that id selected + selection
      haptic. `onPress`: normal mode opens the reader (today's behavior); selection mode
      toggles the id in the set.
- [x] Render a selected affordance over selected covers (accent check badge + subtle
      dim/scale) and a faint ring on unselected covers while selecting — overlay in the grid
      item, no change to `BookCover`'s API.
- [x] Title row: show `{n} Selected` and a **Cancel** button (→ `setSelected(null)`) while
      in selection mode; show the plain `Library` title otherwise.
- [x] Filter row: pin a trash button to the right edge, visible only in selection mode,
      muted/disabled until `selected.size > 0`, red when enabled.

## 5. Wire deletion + confirmation
- [x] Trash tap (with ≥1 selected) opens `ConfirmDialog` with count-aware copy
      (single → `Delete “{title}”?`; many → `Delete {n} books?`).
- [x] Confirm → `removeBooks([...selected])`, close dialog, `setSelected(null)`, success
      haptic. Cancel/backdrop → close dialog, keep selection.

## 6. Verify
- [x] `npx tsc --noEmit` passes.
- [x] On-device (Expo Go): long-press a cover → it selects, others don't, trash appears on
      the filter line; select more, tap trash → styled confirm → Delete removes them; the
      grid, Reading Now, and Search all update; reopening the app shows the books still gone
      (no reseed). Cancel at each step aborts cleanly. Confirmed by the owner.
