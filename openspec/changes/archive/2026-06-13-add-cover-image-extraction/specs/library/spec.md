# library

## ADDED Requirements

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
