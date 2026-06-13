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

