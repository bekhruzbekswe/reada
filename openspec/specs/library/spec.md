# library Specification

## Purpose
TBD - created by archiving change add-reada-mvp. Update Purpose after archive.
## Requirements
### Requirement: Persistent on-device library
The app SHALL store the user's books on the device and show them across Reading Now,
Library, and Search.

#### Scenario: Books persist
- **WHEN** the app is closed and reopened
- **THEN** the previously added books and their reading progress are still present

#### Scenario: First-run seed
- **WHEN** the app launches with no stored books
- **THEN** it seeds the library with the bundled sample EPUB

### Requirement: Library grid
The Library screen SHALL present books in a two-column cover grid with title and author,
and SHALL show a progress indicator on books that are in progress.

#### Scenario: Filter chips
- **WHEN** the user taps the All / Books / Audiobooks chips
- **THEN** the active chip is highlighted (Audiobooks is inert in v1)

#### Scenario: Long titles
- **WHEN** a title or author is longer than the card allows
- **THEN** it is clamped (title max two lines, author one line with ellipsis)

### Requirement: Reading Now home
The Reading Now screen SHALL surface the most recently read book as a "Continue Reading"
card, an "Up Next" shelf of other books, and a quote card.

#### Scenario: Continue reading
- **WHEN** the user taps the Continue Reading card
- **THEN** the reader opens that book at its saved location

### Requirement: Search and browse
The Search screen SHALL filter the library live by title, author, or genre, and SHALL
show a "Browse Genres" grid when the query is empty.

#### Scenario: Live search
- **WHEN** the user types in the search field
- **THEN** matching books appear immediately with a result count

### Requirement: Real cover images
Book covers across Reading Now, Library, and Search SHALL display the EPUB's real cover
image when one has been extracted, and SHALL fall back to the existing typographic
placeholder (deterministic color + serif title/author) when no cover is available. The
fallback keeps the progress overlay and rounded-corner/shadow styling identical to the
image case, so layouts do not shift.

#### Scenario: Cover image shown when available
- **WHEN** a book has a saved cover image
- **THEN** every place that renders its cover shows that image (filling the cover area),
  with the in-progress reading bar still drawn over it where applicable

#### Scenario: Placeholder when no cover
- **WHEN** a book has no saved cover image (e.g. the bundled sample, or a cover-less EPUB)
- **THEN** the typographic placeholder cover is shown, matching the current design

#### Scenario: Existing books are backfilled
- **WHEN** the app launches with books that were added before cover extraction existed
  (including the bundled sample)
- **THEN** the app extracts and saves their covers in the background, one at a time, so
  they fill in without the user re-importing — and books with no cover are marked
  cover-checked so they are not retried indefinitely

#### Scenario: Cover captured when a book is opened
- **WHEN** the user opens a book in the reader and the engine reports a cover the app has
  not yet saved
- **THEN** the cover is persisted from the reader without spawning an extra reader instance

### Requirement: Long-press multi-select in the Library
The Library SHALL provide an iOS-style multi-select mode for choosing books to delete,
entered by long-pressing a book. Selection mode SHALL exist only on the Library screen.

#### Scenario: Long press enters selection mode
- **WHEN** the user long-presses a book cover in the Library grid
- **THEN** the app enters selection mode with only that book selected (all other books
  unselected) and gives haptic feedback

#### Scenario: Tap toggles selection while selecting
- **WHEN** the user taps a book cover while in selection mode
- **THEN** that book's selection toggles on or off and the reader is NOT opened

#### Scenario: Selected books are marked
- **WHEN** one or more books are selected
- **THEN** each selected cover shows a clear selected indicator (a check badge) and the
  title row shows how many books are selected

#### Scenario: Normal tap still opens a book
- **WHEN** the user taps a book cover while NOT in selection mode
- **THEN** the reader opens that book at its saved location (unchanged from before)

#### Scenario: Cancel leaves selection mode
- **WHEN** the user taps the Cancel (✕) control on the filter row, just left of the trash
- **THEN** selection mode ends, all selections clear, and tapping a book opens the reader
  again

### Requirement: Trash affordance on the filter row
The Library SHALL show a red trash control at the right end of the filter row (in line with
the All / Books / Audiobooks chips) while in selection mode, as the entry point to deletion.

#### Scenario: Trash appears in selection mode
- **WHEN** the user is in selection mode
- **THEN** a red trash button is shown at the right end of the filter chip row

#### Scenario: Trash hidden in normal mode
- **WHEN** the user is not in selection mode
- **THEN** no trash button is shown and the filter row appears as before

#### Scenario: Trash disabled with nothing selected
- **WHEN** selection mode is active but no books are selected
- **THEN** the trash control is visibly disabled and tapping it does nothing

### Requirement: Always-confirm deletion with an app-styled dialog
Deleting one or more books SHALL always require explicit confirmation via an in-app dialog
styled consistently with the rest of Reada (serif heading, app colors and tokens, neutral
keep / destructive delete actions) — never a stock system alert, and with no "don't ask
again" option.

#### Scenario: Confirmation shown before any delete
- **WHEN** the user taps the trash control with at least one book selected
- **THEN** a styled confirmation dialog appears describing what will be deleted, with a
  count-aware message (the book's title for one, the number of books for many)

#### Scenario: Confirm deletes the selected books
- **WHEN** the user confirms deletion in the dialog
- **THEN** all selected books are deleted, the dialog closes, selection mode ends, and the
  grid updates to no longer show them

#### Scenario: Cancel keeps the books
- **WHEN** the user cancels the dialog (its cancel action or by dismissing it)
- **THEN** no book is deleted and the current selection is preserved

### Requirement: Complete removal of a deleted book's data
Deleting a book SHALL remove all of its on-device data: the stored EPUB file, the extracted
cover image, the cached locations table, and the book record (including reading progress and
last-read time). Deletion SHALL be reflected everywhere the book appeared.

#### Scenario: Files and records are cleared
- **WHEN** a book is deleted
- **THEN** its EPUB file, cover image file, cached locations table, and persisted record are
  all removed, leaving no reading progress or metadata for it on the device

#### Scenario: Other screens update after deletion
- **WHEN** a book that appeared on Reading Now (e.g. as Continue Reading) or in Search is
  deleted
- **THEN** those screens no longer show it, and Reading Now promotes the next most-recent
  book where applicable

#### Scenario: Deletion persists across restarts
- **WHEN** the user deletes books (including the bundled sample or all books) and reopens
  the app
- **THEN** the deleted books remain gone and are not re-seeded

