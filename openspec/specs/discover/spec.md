# discover Specification

## Purpose
TBD - created by archiving change add-network-book-search. Update Purpose after archive.
## Requirements
### Requirement: Search Project Gutenberg from the Search screen
The Search screen SHALL search Project Gutenberg for the user's query in addition to the
local library, so the user can find new public-domain books. The search SHALL use
Gutenberg's own OPDS search feed as the primary source and MAY fall back to another Project
Gutenberg source (e.g. Gutendex) when the primary fails. Only results that offer an EPUB
download SHALL be shown.

#### Scenario: Network results for a query
- **WHEN** the user types a search query
- **THEN** the app queries Project Gutenberg and shows matching books that have an EPUB
  format, each with its title, author, and (when available) cover thumbnail

#### Scenario: Results that can't be downloaded are excluded
- **WHEN** a result has no available EPUB download
- **THEN** that result is not shown (Reada only surfaces books it can actually download)

#### Scenario: Network search is resilient
- **WHEN** the network is unavailable, the request fails, or returns nothing
- **THEN** the screen shows an unobtrusive empty/error state for the network section and
  never crashes; the local-library section still works

#### Scenario: A slow or unresponsive source never hangs the UI
- **WHEN** a search source is slow or stops responding
- **THEN** the request times out and the app either falls back to another source or shows
  the error state — the "searching" indicator never spins indefinitely

#### Scenario: Superseded queries are dropped
- **WHEN** the user changes the query before a previous network request finishes
- **THEN** the stale request is abandoned and only the latest query's results are shown

### Requirement: Two-section search results
The Search screen SHALL present results in two clearly separated sections: the user's own
library and books found on Project Gutenberg.

#### Scenario: My Library section
- **WHEN** local books match the query
- **THEN** they appear in a "My Library" section and tapping one opens it in the reader
  (unchanged from before)

#### Scenario: Owned book that Gutenberg also matches
- **WHEN** a book already in the library is also returned by the Project Gutenberg search
  for the current query (e.g. the user is browsing a genre that book belongs to)
- **THEN** that book also appears in the "My Library" section, even if its stored genre
  does not literally contain the search term — because Gutenberg associates the book with
  this query

#### Scenario: Network section
- **WHEN** Project Gutenberg books match the query
- **THEN** they appear in a separate "From Project Gutenberg" section, each with a download
  control rather than opening the reader

### Requirement: Download a found book into the library
The user SHALL be able to download a Project Gutenberg result into the library in one tap.
The downloaded EPUB SHALL be stored on the device and added to the library exactly like an
imported book, including cover/metadata extraction.

#### Scenario: One-tap download
- **WHEN** the user taps the download control on a network result
- **THEN** the book's EPUB is downloaded into app storage and added to the library, after
  which it appears in the Library and Reading Now screens

#### Scenario: Download progress
- **WHEN** a download is in progress
- **THEN** the download control shows the progress in place (a progress ring with the
  percentage) without shifting the row's layout

#### Scenario: Downloaded book gets its cover and metadata
- **WHEN** a downloaded EPUB contains a cover image and metadata
- **THEN** the book shows its real title, author, and cover shortly after download, via the
  same extraction used for imports

#### Scenario: Failed download
- **WHEN** a download fails (network error or non-success response)
- **THEN** no broken book is added, the row returns to its download control, and the user is
  shown an error notification

### Requirement: Downloaded books are tagged from the browsed genre
A book downloaded while the user is browsing one of the defined genre categories SHALL be
tagged with that genre, so its label reads naturally and local genre search matches it. A
book found by a plain title/author search SHALL NOT be assigned a genre from the query; it
falls back to a generic label. Genre tagging SHALL NOT require any extra network request.

#### Scenario: Downloaded via a genre browse
- **WHEN** the user downloads a book while browsing one of the defined genre categories
  (e.g. Horror)
- **THEN** the book is tagged with that genre

#### Scenario: Title/author search does not invent a genre
- **WHEN** the user downloads a book found by a plain title or author search
- **THEN** the book is not tagged with the search text as a genre and falls back to a
  generic label

### Requirement: Owned books drop out of the network list on the next search
A book already in the library when a Project Gutenberg result set loads SHALL NOT be listed
in the network section for that result set; it appears under My Library instead. A book the
user downloads from the list SHALL remain in place (showing its done state) until the next
search, so the user does not lose the row they just acted on — it is dropped from the network
section only when fresh results load.

#### Scenario: Already-owned result is not listed under Gutenberg
- **WHEN** a search returns a Project Gutenberg result for a book already in the library
- **THEN** that result is omitted from the network section and the book is shown under My
  Library

#### Scenario: A freshly downloaded book stays in place
- **WHEN** the user downloads a book from the network list
- **THEN** its row remains in the network list showing the done state (it is not removed out
  from under the user), and it does NOT also appear under My Library — each book stays in
  exactly one section until the next search

#### Scenario: Downloaded books drop out on the next search
- **WHEN** the user runs a new search after downloading a book
- **THEN** the downloaded book is no longer listed in the network section (it lives under My
  Library)

#### Scenario: All results already owned
- **WHEN** every Project Gutenberg result for the query was already in the library when it
  loaded
- **THEN** the network section indicates the matching books are already in the library

### Requirement: Auto-dismissing download notification
After a download finishes, the Search screen SHALL show a success or error notification,
styled consistently with the Add screen, that auto-dismisses after a few seconds and can
also be dismissed immediately.

#### Scenario: Success notification
- **WHEN** a download completes successfully
- **THEN** a success notification naming the book appears and disappears on its own after a
  few seconds (≈2–3s)

#### Scenario: Error notification
- **WHEN** a download fails
- **THEN** an error notification appears and auto-dismisses after a few seconds

#### Scenario: Manual dismiss
- **WHEN** the user taps the notification's close control before it times out
- **THEN** the notification disappears immediately

