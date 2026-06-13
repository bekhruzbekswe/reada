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

