## Why

The quote card on the Reading Now screen is a hardcoded *Pride and Prejudice* placeholder — the same line for every user, forever. It should feel alive: real, attributed quotes drawn from the books the owner actually reads, refreshed enough to be a small daily delight without becoming noise (or a battery/network drain).

## What Changes

- Replace the static quote card in `src/app/(tabs)/index.tsx` with a dynamic one sourced from **Wikiquote** (Wikimedia Action API).
- **Once per day**, resolve each library book to its Wikiquote page (title search → parse wikitext → extract attributed quotes) and cache a combined **quote pool** for the day.
- **Throughout the day**, rotate the displayed quote every **3–5 minutes** from the cached pool — offline, no re-fetch.
- **Fallback** when the library is empty *or* no book resolves to a Wikiquote page: Wikiquote **Quote of the Day** (fetched and cached daily). **No hardcoded quotes anywhere.**
- If the daily fetch fails and no cache exists (e.g. first run offline): the card is **hidden gracefully** rather than showing placeholder text.
- Show a small **"via Wikiquote"** attribution to honor CC BY-SA, and send a descriptive `Api-User-Agent` identifying Reada.

## Capabilities

### New Capabilities
- `quote-card`: behavior of the Reading Now quote card — daily Wikiquote sourcing for library books, intraday rotation from cache, Quote-of-the-Day fallback, attribution, and graceful empty/offline states.

### Modified Capabilities
<!-- None. Library/import/reader/profile requirements are unchanged; this adds a new, self-contained capability. -->

## Impact

- **New code**: `src/lib/quotes.ts` — Wikiquote client (search, parse wikitext → quotes, Quote-of-the-Day), daily cache, and rotation helpers.
- **Modified**: `src/app/(tabs)/index.tsx` — the quote card consumes the new source instead of static text.
- **Storage**: a new AsyncStorage key for the day's cached quote pool + per-book page resolution (keyed by date so it refreshes daily).
- **Network**: outbound HTTPS to `en.wikiquote.org` (MediaWiki Action API, `origin=*`); read-only, no auth, no key.
- **Dependencies**: none added — uses built-in `fetch`. Fully Expo Go compatible (pure JS, no native module).
- **Licensing**: quote content is CC BY-SA; the card must display Wikiquote attribution.
