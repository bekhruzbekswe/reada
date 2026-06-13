## Context

Deletion is purely additive on the data side: `library-store.tsx` already exposes
`removeBook(id)`, which calls `deleteBookFile(book)` (EPUB + cover image),
`deleteLocations(id)` (the cached epub.js locations table), filters the book out of state,
and persists. The work is the **Library UX** — a long-press selection mode and a confirm
dialog that matches the mockup — plus a small batch seam so deleting many books is one
state update / one write rather than N.

## Goals / Non-Goals

- **Goals:** iOS-style long-press multi-select scoped to the Library; a trash button on the
  filter line; an always-shown, app-styled confirmation; complete removal of every on-device
  trace of a deleted book; other screens stay correct with no extra work.
- **Non-goals:** swipe-to-delete, an edit/"Select" toolbar button (long-press is the only
  entry), undo / trash-can recovery, deleting from Reading Now or Search, archiving vs
  deleting, audiobook deletion (none exist in v1).

## Decisions

### Selection mode lives entirely in the Library screen
A single piece of local state drives everything:
`const [selected, setSelected] = useState<Set<string> | null>(null)`. `null` = normal mode;
a `Set` (possibly empty) = selection mode.
- **Enter:** `onLongPress` on a cover → `setSelected(new Set([id]))` + a selection haptic
  (`Haptics.selectionAsync` / impact). The long-pressed book is the only one selected; the
  rest are unselected because the set holds just that id.
- **Toggle:** while `selected != null`, `onPress` toggles the id in the set instead of
  opening the reader. In normal mode `onPress` opens the reader as today.
- **Exit:** a **Cancel** text button in the title row sets `selected` back to `null`. We
  keep selection mode active even when the set becomes empty (matches iOS — you can deselect
  all and the trash just disables); Cancel is the explicit way out.
- Switching filter chips keeps selection mode but is harmless; Audiobooks shows an empty
  grid so there's nothing to long-press there.

### Trash on the filter row, Cancel in the title row
The user asked for the bin "in the same line as All Books and Audiobooks." The filter row
becomes `chips (left) … trash (pinned right)`; the trash renders only in selection mode and
is disabled (muted) until `selected.size > 0`, red (`Colors.signoutText`) when enabled.
Exiting needs its own affordance, so **Cancel** sits at the right edge of the "Library"
title row and the title swaps to a live `{n} Selected` count while selecting — keeping the
two controls visually separated (exit up top, destructive action on the action row).

### Selected-cover affordance
A selected cover shows a filled accent-green circle with a white check (reuse `IconCheck`)
pinned to a corner of the `BookCover`, plus a subtle dim/scale so selection reads at a
glance. Unselected covers in selection mode get a faint empty ring so it's clear they're
tappable targets. This is local styling in the grid item, not a change to `BookCover`'s API
(wrap it / overlay), so other screens that render `BookCover` are untouched.

### Custom confirmation dialog, never the native Alert
A reusable `ConfirmDialog` built on RN `<Modal transparent animationType="fade">`:
dimmed backdrop, centered rounded card, **Newsreader** serif title, sans body, and two
buttons — neutral **Keep** and destructive **Delete** (`Colors.signoutText`). Copy carries
personality and is honest about permanence, and adapts to count:
- one book → title "Delete “{title}”?", body "This book and your place in it will be gone
  for good."
- many → title "Delete {n} books?", body "These {n} books and all your reading progress
  will be gone for good."
Always shown — there is no "don't ask again". Confirm runs the delete; Cancel/backdrop tap
dismisses and leaves the selection intact.

### Batch delete in one update
Add `removeBooks(ids: string[])` to the store: for each id resolve the book and fire
`deleteBookFile` + `deleteLocations` (fire-and-forget, mirroring `removeBook`), then do a
single `setBooks(prev => prev.filter(b => !idSet.has(b.id)))` with one `saveBooks`. The
Library calls this with the selected set, then exits selection mode and fires a success
haptic. `removeBook` stays for any single-id callers.

### Other screens need no changes
Reading Now's `currentBook`, Search results, and the cover-extractor queue are all
`useMemo`/derived from `books`. Removing books from that one array re-renders them
correctly — e.g. deleting the continue-reading book promotes the next most-recent.

## Risks / Trade-offs

- **Deleting the bundled sample / all books is permanent.** After deletion an empty (or
  reduced) list is persisted; the first-run seed only fires when *nothing* has ever been
  stored, so the sample does not reappear. This is the intended behavior for a delete
  feature; called out so it isn't mistaken for a reseed bug.
- **No undo.** A personal-use app; the always-on confirmation is the safety net. Undo/trash
  is a possible future change, explicitly out of scope here.
- **Accidental long-press.** Mitigated by requiring confirmation and by Cancel; the default
  RN long-press delay (~500ms) is deliberate enough.

## Migration

None. No schema or storage-key changes; `Book` is unchanged. Purely additive UI plus a new
store method. Existing libraries work as-is.
