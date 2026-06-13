# reader

## MODIFIED Requirements

### Requirement: Progress persistence
The reader SHALL track and persist **whole-book** reading progress per book (a single
0–100 percentage spanning the entire book, not the current chapter), and SHALL preserve
it across sessions without corruption.

#### Scenario: Resume later
- **WHEN** the user closes a book and reopens it
- **THEN** it resumes at the last-read location and the library reflects the same whole-book
  progress percentage it had when closed

#### Scenario: Resume is page-accurate in long books
- **WHEN** the user reads several pages of a long book and then closes it
- **THEN** reopening resumes on the exact page they left (the saved location is the latest
  page turned, not an earlier page from a throttled/rounded save)

#### Scenario: Progress is not reset while the location table is generating
- **WHEN** a resumed book is opening and the reader's whole-book location table has not yet
  finished generating (no whole-book percentage is available)
- **THEN** the reader SHALL NOT overwrite the book's saved progress with a placeholder value

#### Scenario: Progress advances as the whole book is read
- **WHEN** the user turns pages and the whole-book percentage changes
- **THEN** the saved progress updates to that whole-book percentage (persisted only when the
  rounded percentage changes)

#### Scenario: Reaching the end marks the book finished
- **WHEN** the user reaches the end of the book
- **THEN** the book is recorded as finished and counts toward the Profile "Finished" stat,
  and remains finished even if the user later reopens it and reads earlier pages
