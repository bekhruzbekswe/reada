# import

## MODIFIED Requirements

### Requirement: Import an EPUB from the device
The Add Book screen SHALL let the user pick an `.epub` file and add it to the library. The
import-confirmation notification SHALL auto-dismiss after a few seconds (and may also be
dismissed immediately), using the same shared notification component as download
confirmations.

#### Scenario: Pick and import
- **WHEN** the user taps the drop zone and selects an `.epub` file
- **THEN** the file is copied into app storage, a progress indicator shows in place of
  the drop zone, and on completion the book is added to the library

#### Scenario: Only EPUB is selectable
- **WHEN** the file picker opens
- **THEN** only EPUB files are selectable (other types are disabled), so no
  unsupported-format text is needed

#### Scenario: Import confirmation auto-dismisses
- **WHEN** an import completes
- **THEN** the screen returns to the drop zone and a notification appears with the result,
  which auto-dismisses on its own after a few seconds (≈2–3s)

#### Scenario: Confirmation can be dismissed immediately
- **WHEN** the import-confirmation notification is showing and the user taps its close
  control
- **THEN** the notification disappears immediately rather than waiting for the timeout

#### Scenario: Cancel
- **WHEN** the user dismisses the picker without choosing a file
- **THEN** the screen stays on the idle drop zone with no error
