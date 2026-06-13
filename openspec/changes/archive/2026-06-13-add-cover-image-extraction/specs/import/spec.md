# import

## ADDED Requirements

### Requirement: Extract cover and metadata on import
On import, the app SHALL extract the EPUB's cover image and real metadata (title,
author) and persist them with the book, without requiring the user to open it. Cover
extraction reuses the reading engine (no new dependency, Expo Go–safe) and SHALL NOT
block the import from completing.

#### Scenario: Cover captured at import
- **WHEN** a newly imported EPUB contains a cover image
- **THEN** the cover is saved to app storage and the book shows that cover image in the
  Library / Reading Now grids shortly after import, without the user opening the book

#### Scenario: Real title and author replace placeholders
- **WHEN** an imported EPUB declares a title and/or author in its metadata
- **THEN** the placeholder title (derived from the filename) and author (`Imported`) are
  replaced with the EPUB's real values

#### Scenario: EPUB without a cover
- **WHEN** an imported EPUB has no cover image
- **THEN** the book keeps the typographic placeholder cover and is marked as
  cover-checked so extraction is not retried on every launch

#### Scenario: Extraction never blocks or breaks import
- **WHEN** cover/metadata extraction is slow, fails, or the EPUB is malformed
- **THEN** the import still completes, the book is added to the library, and the book
  simply falls back to the placeholder cover and its filename-derived title
