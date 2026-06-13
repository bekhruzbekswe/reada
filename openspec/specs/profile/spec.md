# profile Specification

## Purpose
TBD - created by archiving change add-reada-mvp. Update Purpose after archive.
## Requirements
### Requirement: Profile screen
The Profile screen SHALL show a full-bleed photo banner with the reader's name and an
"with you since" line, reading stats, and a yearly reading-goal card.

#### Scenario: Open profile
- **WHEN** the user taps the avatar on Reading Now
- **THEN** the Profile screen opens

#### Scenario: Photo banner
- **WHEN** the Profile screen renders
- **THEN** the photo fills the width edge-to-edge with the name overlaid bottom-left, and
  the bottom of the photo darkens to a dark edge that separates it from the content below

#### Scenario: Reading stats and goal
- **WHEN** the Profile screen renders
- **THEN** it shows In-library / Finished / Reading counts derived from the library, and a
  yearly reading-goal progress card

#### Scenario: Finished and Reading counts reflect real progress
- **WHEN** the stats are computed
- **THEN** "Finished" counts books that have been finished (reached the end, or saved at
  ≥ 99% before finished-state tracking existed) and "Reading" counts books that are
  started but not finished, and the yearly goal card counts finished books

#### Scenario: A finished book stays counted
- **WHEN** a finished book is reopened and the user reads earlier pages, lowering its
  current position
- **THEN** it still counts as Finished (finished state is sticky, not a live threshold)

