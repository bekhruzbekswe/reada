## 1. Wikiquote client (`src/lib/quotes.ts`)

- [x] 1.1 Create `src/lib/quotes.ts` with a `Quote` type (`text`, `bookTitle`, `bookAuthor`, optional `section`/`attr`) and a shared `fetchJson` helper that sets a descriptive `User-Agent` and uses an `AbortController` timeout.
- [x] 1.2 Implement `resolvePage(title)` — `list=search` with an `intitle:"<title>"` bias and a plain-title fallback; return the top page title or `null` for no match.
- [x] 1.3 Implement `parseQuotes(wikitext)` — strip wiki markup (`'''`/`''`, `[[links]]`, `{{templates}}`, `<ref>`, HTML), split top-level `*` bullets into quotes, fold `**` sub-bullets into attribution, skip non-quote sections (External links/See also/References/About/Misattributed/Disputed), and keep only ~40–280 char lines. (Port the HTML tester's parser.)
- [x] 1.4 Implement `fetchBookQuotes(book)` — resolve → `action=parse&prop=wikitext` → `parseQuotes`, tagging each with the book's title/author.
- [x] 1.5 Implement `fetchQuoteOfTheDay()` — parse the dated subpage `Wikiquote:Quote of the day/<Month D, YYYY>` (local date) with its own small extractor (quote text + author).

## 2. Daily cache + pool building (`src/lib/quotes.ts` + storage)

- [x] 2.1 Define AsyncStorage shape: a date-keyed pool cache (`{ date, quotes[] }`) and a per-book page-resolution cache (resolved title, including a negative "no page" marker) to avoid repeat searches.
- [x] 2.2 Implement `buildDailyPool(books)` — for each book reuse the resolution cache or resolve, fetch+parse its quotes, combine into one pool; persist keyed to the current local date.
- [x] 2.3 Implement `getDailyQuotes(books)` entry point — return the cached pool if it matches today; otherwise rebuild. When the pool is empty or there are no books, return the cached/fetched Quote of the Day instead.
- [x] 2.4 Make fetching non-blocking and fault-tolerant — retain the most recent successful cache on failure; surface "no quote available" cleanly when nothing is cached.

## 3. Reading Now card integration (`src/app/(tabs)/index.tsx`)

- [x] 3.1 Replace the hardcoded quote text with state driven by `getDailyQuotes`, loaded on mount/focus.
- [x] 3.2 Add a rotation timer (`ROTATE_MS` ≈ 4 min within the 3–5 min band) that picks a random non-repeating quote from the pool; clear the timer on blur/unmount.
- [x] 3.3 Render attribution dynamically — book title for library quotes, quoted author for Quote of the Day — and switch the eyebrow between "FROM YOUR LIBRARY" and "QUOTE OF THE DAY".
- [x] 3.4 Add a small "via Wikiquote" attribution label on the card, preserving the existing green gradient styling/tokens.
- [x] 3.5 Hide the quote card entirely when no quote is available (no placeholder).

## 4. Verify in Expo Go

- [x] 4.1 With a library of resolvable books: card shows library quotes, rotates over time, and attribution matches the source book.
- [x] 4.2 Empty library and an unresolvable-book-only library both fall back to the Quote of the Day.
- [x] 4.3 Offline / fetch-failure: the screen renders normally, the last good cache is shown or the card hides; run `npm run lint` clean.
