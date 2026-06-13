# profile

## ADDED Requirements

### Requirement: Profile screen
The Profile screen SHALL show a full-bleed photo banner with the reader's name, reading
stats, a yearly reading-goal card, and a Sign Out control.

#### Scenario: Open profile
- **WHEN** the user taps the avatar on Reading Now
- **THEN** the Profile screen opens

#### Scenario: Photo banner
- **WHEN** the Profile screen renders
- **THEN** the photo fills the width edge-to-edge with the name overlaid bottom-left and
  the bottom of the photo fades smoothly into the page

#### Scenario: Reading stats and goal
- **WHEN** the Profile screen renders
- **THEN** it shows Finished / Day-streak / This-year stats and a reading-goal progress
  card derived from the library
