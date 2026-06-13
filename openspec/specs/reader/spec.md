# reader Specification

## Purpose
TBD - created by archiving change add-reada-mvp. Update Purpose after archive.
## Requirements
### Requirement: Reflowable EPUB reading
The reader SHALL render an EPUB with reflowable text so layout adapts to the chosen
font size and theme.

#### Scenario: Open a book
- **WHEN** the user taps a book in the library
- **THEN** the reader opens full-screen and displays the book's content (resuming the
  saved location if one exists)

#### Scenario: Turn pages
- **WHEN** the user taps the left edge / right edge of the page
- **THEN** the reader navigates to the previous / next page respectively

### Requirement: Display controls
The reader SHALL let the user adjust font size and choose a Light, Sepia, or Dark theme.

#### Scenario: Change font size
- **WHEN** the user taps A− or A+ in the type panel
- **THEN** the body text size decreases / increases within the range 15–26px and the
  text reflows

#### Scenario: Change theme
- **WHEN** the user selects Light, Sepia, or Dark
- **THEN** the page background, text color, and chrome update to that theme and the
  choice persists across sessions

### Requirement: Auto-fading chrome
The reader chrome (top bar + bottom progress) SHALL stay out of the way while reading.

#### Scenario: Chrome auto-fades
- **WHEN** the book has been open for ~3.5s without interaction
- **THEN** the top and bottom chrome fade out, leaving only the page

#### Scenario: Reveal chrome
- **WHEN** the user taps the center of the page
- **THEN** the chrome reappears and re-arms the auto-fade timer

### Requirement: Reading typography
The reading view SHALL follow established long-form readability guidance.

#### Scenario: Comfortable measure on large screens
- **WHEN** the reader is shown on a wide screen (tablet / landscape)
- **THEN** the text column is capped (~640px) and centered so line length stays within
  a comfortable range rather than stretching edge to edge

#### Scenario: Alignment and hyphenation
- **WHEN** body text is rendered
- **THEN** it is left-aligned (ragged right) with hyphenation enabled, avoiding the large
  word gaps justified text produces on a narrow column

#### Scenario: Adjustable line spacing
- **WHEN** the user changes line spacing in the type panel
- **THEN** the body line-height updates live (range ~1.3–2.0, default ~1.55) and the choice persists

#### Scenario: Reading typeface
- **WHEN** a book is displayed
- **THEN** body text uses the app's brand serif (Newsreader), falling back to the system
  reading serif (New York / Georgia) if the embedded font is unavailable

### Requirement: Progress persistence
The reader SHALL track and persist **whole-book** reading progress per book (a single
0–100 percentage spanning the entire book, not the current chapter) plus the exact last-read
location, and SHALL preserve them across sessions without corruption, including on large books.

#### Scenario: Resume later
- **WHEN** the user closes a book and reopens it
- **THEN** it resumes at the last-read location and the library reflects the same whole-book
  progress percentage it had when closed

#### Scenario: Every page turn is saved
- **WHEN** the user turns a page
- **THEN** the new location and whole-book percentage are persisted (the store skips the write
  only when nothing changed), so closing at any page resumes on that exact page

#### Scenario: Resume is page-accurate after reflow
- **WHEN** a resumed book is displayed and the reading font/theme reflows the text
- **THEN** the reader re-navigates to the saved location after the reflow settles so it lands
  on the exact saved page, not a page or two behind

#### Scenario: Large books stay navigable and saveable
- **WHEN** a book is opened
- **THEN** the reader uses a cached whole-book location index when available (and builds +
  caches it on first open, covering the page until ready) so page navigation works and
  progress saves without being starved by index generation

#### Scenario: Progress is not reset before the index is ready
- **WHEN** events fire before the whole-book location index is available
- **THEN** the reader SHALL NOT overwrite the book's saved progress with a placeholder value

#### Scenario: Reaching the end marks the book finished
- **WHEN** the user reaches the end of the book
- **THEN** the book is recorded as finished and counts toward the Profile "Finished" stat,
  and remains finished even if the user later reopens it and reads earlier pages

