## Context

The Reading Now screen (`src/app/(tabs)/index.tsx`) ends with a green gradient quote card that is hardcoded to a single *Pride and Prejudice* line. We want it to show real, rotating, attributed quotes tied to the owner's library.

Prior research (this session) settled the source: hobby quote APIs (Prayush, Recite, Quotable) are down or dead; Google's official Custom Search API is retiring (Jan 2027) and scraping Google reliably means a paid SERP API that only yields messy snippets; on-device EPUB text extraction is heavy. **Wikiquote** (the Wikimedia Action API at `en.wikiquote.org/w/api.php`) was verified live to return ~120 clean, verbatim, attributed quotes for a classic and to resolve a 2025 title — free, no key, on Wikimedia infrastructure, CC BY-SA.

Hard constraints: must run in **Expo Go** (pure JS, no native modules), SDK 54.

## Goals / Non-Goals

**Goals:**
- Replace the static card with quotes drawn from the library's books, refreshed daily and rotated intraday.
- One small network burst per day; rotation is fully offline.
- Graceful fallback to Wikiquote "Quote of the Day" with no hardcoded quotes.
- Zero new dependencies; Expo Go safe.

**Non-Goals:**
- Per-chapter or per-character quote targeting.
- Non-English Wikiquote subdomains (English only in v1).
- A manual "pick this book's Wikiquote page" UI (deferred; auto-resolution only).
- Sharing/favoriting quotes, or surfacing quotes anywhere but this card.

## Decisions

**1. Source: Wikiquote MediaWiki Action API via `fetch`.**
Chosen over (a) hobby quote APIs — unreliable/dead; (b) paid SERP/Google — recurring cost, snippet-quality, retiring official API; (c) LLM generation — hallucinates quotes/attribution for non-famous books; (d) on-device EPUB extraction — heavy parsing per book. Wikiquote is free, structured, attributed, and reliable. No SDK additions — plain `fetch`.

**2. No CORS handling needed in-app.** CORS applies to browsers; React Native `fetch` is not subject to it, so the `origin=*` param (needed by the HTML tester) is unnecessary here. We will set a descriptive `User-Agent` (allowed in RN, unlike browsers) per Wikimedia API etiquette.

**3. Daily-cache + intraday-rotation architecture.**
- A `quotes.ts` lib exposes: resolve a book → page; parse a page's wikitext → `Quote[]`; fetch Quote of the Day; and build/read the day's cache.
- On Reading Now mount/foreground, if no cached pool exists for **today's local date**, build one: for each book, resolve to a page (reusing a persisted per-book resolution cache to skip repeat searches) and parse its quotes; combine into one pool; persist keyed by date.
- A timer rotates the shown quote every **4 minutes** (within the requested 3–5 min band; a single `ROTATE_MS` constant). Selection is random, avoiding an immediate repeat. The pool is reshuffled when rebuilt each day → "fresh" without re-fetching.
- Alternative considered: re-fetch on every rotation — rejected (needless network/battery). Alternative: weight the current book's quotes higher — deferred; equal-weight pool is simpler and still feels personal.

**4. Resolution: search with a title bias.** Use `list=search` with `intitle:"<title>"` first, falling back to a plain title search, then take the top result (the tester showed the work page ranks first). Persist the resolved page title — and a negative marker for "no page" — per book so we don't re-search daily. Pages change slowly, so re-parsing quotes daily is the only recurring cost, and it naturally picks up new books and edits.

**5. Parser: reuse the tester's heuristics.** Strip wiki markup (`'''`, `''`, `[[links]]`, `{{templates}}`, `<ref>`, HTML), split top-level `*` bullets into quotes, fold `**` sub-bullets into attribution, skip non-quote sections (`External links`, `See also`, `References`, `About`, `Misattributed`, `Disputed`, etc.), and keep only reasonable-length lines (≈40–280 chars) so the card shows a clean, medium-length quote.

**6. Quote of the Day fallback.** Parse the dated subpage `Wikiquote:Quote of the day/<Month D, YYYY>` (verified live). Its template format differs from book pages, so it gets its own small extractor (quote text + author). Cached once per day. Used when the library is empty or the pool comes back empty.

**7. Attribution & degradation.** The card shows the source book's title+author (library record) for library quotes, the quoted author for QOTD, and a small "via Wikiquote" label (CC BY-SA). Fetching never blocks render; on failure we keep the last good cache; with no cache at all (first run offline) the card hides rather than showing placeholder text.

## Risks / Trade-offs

- **Coverage gaps for obscure/modern books** → pool simply omits them; if the whole pool is empty, QOTD covers it. A future manual page-picker could close gaps.
- **Wrong page resolution (author/disambiguation page instead of the work)** → mitigated by `intitle:` bias + section/length filtering; for a personal app an occasional off-target quote is acceptable. Deferred manual override.
- **Wikiquote markup variance / leftover noise** → length + section filters drop most; tolerated for a personal reader.
- **QOTD subpage/template format changes** → isolated in its own extractor; on parse failure the card hides gracefully.
- **Wikimedia etiquette** → one small daily burst, descriptive User-Agent, cache-first; well within acceptable use.
- **Stale quotes if offline for days** → acceptable; last good cache persists until a successful refresh.

## Migration Plan

Pure addition. Implementation: add `src/lib/quotes.ts`, wire the card in `index.tsx`, add the AsyncStorage cache key(s). Removing the static quote text is the only deletion. Rollback = revert `index.tsx` and remove `quotes.ts`; the new cache key is self-contained, so no data migration. First run while offline degrades to a hidden card until the first successful fetch.

## Open Questions

- Exact rotation cadence within 3–5 min (defaulting to 4 min; trivial to tune).
- Whether to bias selection toward the currently-reading book (default: equal-weight pool).
- Whether to persist shown-quote history across app restarts (default: in-memory only).
