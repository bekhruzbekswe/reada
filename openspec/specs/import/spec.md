# import Specification

## Purpose
TBD - created by archiving change add-reada-mvp. Update Purpose after archive.
## Requirements
### Requirement: Import an EPUB from the device
The Add Book screen SHALL let the user pick an `.epub` file and add it to the library.

#### Scenario: Pick and import
- **WHEN** the user taps the drop zone and selects an `.epub` file
- **THEN** the file is copied into app storage, a progress indicator shows in place of
  the drop zone, and on completion the book is added to the library

#### Scenario: Only EPUB is selectable
- **WHEN** the file picker opens
- **THEN** only EPUB files are selectable (other types are disabled), so no
  unsupported-format text is needed

#### Scenario: Import confirmation
- **WHEN** an import completes
- **THEN** the screen returns to the drop zone and a notification banner drops in with
  the title and a "Read" action that opens the new book

#### Scenario: Cancel
- **WHEN** the user dismisses the picker without choosing a file
- **THEN** the screen stays on the idle drop zone with no error

