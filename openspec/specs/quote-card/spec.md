# quote-card Specification

## Purpose
Defines the behavior of the Reading Now quote card: daily Wikiquote sourcing for the owner's library books, intraday rotation from a cached pool, Quote-of-the-Day fallback, attribution, and graceful empty/offline states. No hardcoded quotes.
## Requirements
### Requirement: Library-sourced quote pool
The system SHALL, once per local calendar day, build a pool of attributed quotes by resolving each book in the library to its Wikiquote page and extracting quotes from that page. The pool SHALL be cached and reused for the remainder of that day without further network requests.

#### Scenario: Building the daily pool
- **WHEN** the Reading Now screen is shown and no cached quote pool exists for the current local date
- **THEN** the system resolves each library book to a Wikiquote page, extracts its quotes, combines them into a single pool, and caches the pool keyed to the current date

#### Scenario: Reusing the cached pool within the day
- **WHEN** the Reading Now screen is shown and a cached pool already exists for the current local date
- **THEN** the system uses the cached pool and makes no network requests

#### Scenario: Book with no Wikiquote page
- **WHEN** a library book cannot be resolved to a Wikiquote page
- **THEN** that book contributes no quotes to the pool and the build continues with the remaining books

#### Scenario: Extraction excludes non-quote content
- **WHEN** quotes are extracted from a Wikiquote page
- **THEN** non-quote sections (such as "External links", "See also", "References", "About", "Misattributed", "Disputed") are excluded, wiki markup is stripped, and only quotation lines within a reasonable length are kept

### Requirement: Intraday quote rotation
While the Reading Now screen is visible, the system SHALL rotate the displayed quote, selecting from the cached pool, on an interval between 3 and 5 minutes. Each rotation SHALL avoid immediately repeating the previously shown quote when the pool contains more than one quote.

#### Scenario: Rotation on interval
- **WHEN** the Reading Now screen has been visible for the rotation interval
- **THEN** the card displays a different quote selected from the cached pool

#### Scenario: Single-quote pool
- **WHEN** the cached pool contains exactly one quote
- **THEN** the card continues to display that quote without error

### Requirement: Per-quote attribution
Each displayed library quote SHALL be attributed to the title of the book it was sourced from.

#### Scenario: Showing library attribution
- **WHEN** a library-sourced quote is displayed
- **THEN** the card shows the source book's title with the quote

### Requirement: Quote of the Day fallback
WHEN the library is empty, or no library book resolves to a Wikiquote page (the pool is empty), the system SHALL display the Wikiquote "Quote of the day" for the current date, fetched and cached once per day. The system SHALL NOT display hardcoded placeholder quotes in any state.

#### Scenario: Empty library
- **WHEN** the library contains no books
- **THEN** the card displays the Wikiquote Quote of the Day with its author attribution

#### Scenario: No resolvable books
- **WHEN** the library contains books but none resolve to a Wikiquote page
- **THEN** the card displays the Wikiquote Quote of the Day

### Requirement: Wikiquote attribution and request etiquette
The quote card SHALL display a visible "via Wikiquote" attribution whenever a Wikiquote-sourced quote is shown, and requests to the Wikimedia API SHALL include a descriptive User-Agent identifying the app.

#### Scenario: Attribution visible
- **WHEN** any Wikiquote-sourced quote (library or Quote of the Day) is displayed
- **THEN** a "via Wikiquote" label is visible on the card

### Requirement: Non-blocking, fault-tolerant rendering
Quote fetching SHALL NOT block rendering of the Reading Now screen. On fetch failure the system SHALL retain the most recent successful cache. When no quote is available at all, the card SHALL be hidden rather than showing placeholder text.

#### Scenario: Fetch fails with prior cache
- **WHEN** the daily quote fetch fails but a previously cached pool or Quote of the Day exists
- **THEN** the card displays the most recent cached quote and the rest of the screen renders normally

#### Scenario: Fetch fails with no cache
- **WHEN** no quote data is cached and all fetches fail
- **THEN** the quote card is hidden and the rest of the Reading Now screen renders normally
