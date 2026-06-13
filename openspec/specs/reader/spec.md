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
The reader SHALL track and persist reading progress per book.

#### Scenario: Resume later
- **WHEN** the user closes a book and reopens it
- **THEN** it resumes at the last-read location and the library reflects the updated
  progress percentage

