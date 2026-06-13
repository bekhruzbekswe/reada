import AsyncStorage from '@react-native-async-storage/async-storage';

import { Book } from './books';

/**
 * Wikiquote client + daily quote-pool cache for the Reading Now quote card.
 *
 * Once per local day we resolve each library book to its Wikiquote page, parse the
 * wikitext into attributed quotes, and cache a combined pool keyed to the date + the
 * current library. The card rotates through that pool offline for the rest of the day.
 * When the library is empty or nothing resolves, we fall back to Wikiquote's
 * "Quote of the day". Content is CC BY-SA — the card shows a "via Wikiquote" credit.
 *
 * Pure JS (built-in `fetch`), so it runs in Expo Go with no native module.
 */

export type Quote = {
  /** The cleaned quotation text (no wiki markup, no wrapping quote characters). */
  text: string;
  /** Source book title — set for library quotes, empty string for Quote of the Day. */
  bookTitle: string;
  /** Source book author — set for library quotes. */
  bookAuthor: string;
  /** Chapter / speaker context from the page's `**` sub-bullet (library quotes). */
  section?: string;
  /** The quoted author — used by Quote of the Day, which has no source book. */
  attr?: string;
};

const API = 'https://en.wikiquote.org/w/api.php';
// Descriptive User-Agent per Wikimedia API etiquette (RN allows setting it; browsers don't).
const USER_AGENT = 'Reada/1.0 (personal EPUB reader; https://github.com/reada-app)';
const FETCH_TIMEOUT_MS = 8000;

const POOL_KEY = 'reada:quotes:pool:v1';
const QOTD_KEY = 'reada:quotes:qotd:v1';
const RESOLVED_KEY = 'reada:quotes:resolved:v1';

// ── HTTP ────────────────────────────────────────────────────────────────────

/** GET the Action API as JSON, with a descriptive UA and an AbortController timeout. */
async function fetchJson(params: Record<string, string>): Promise<any> {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API}?${query.toString()}`, {
      headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Wikiquote HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ── Wikitext cleaning + parsing ──────────────────────────────────────────────

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&lt;': '<',
  '&gt;': '>',
};

/** Strip wiki/HTML markup from a single line down to plain readable text. */
function cleanMarkup(input: string): string {
  let text = input;
  // HTML comments, then <ref> notes (self-closing + paired).
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(/<ref[^>]*\/>/gi, '');
  text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  // {{templates}} — repeat to unwrap nesting from the inside out.
  let prev: string;
  do {
    prev = text;
    text = text.replace(/\{\{[^{}]*\}\}/g, '');
  } while (text !== prev);
  // [[links]] — keep the display label, drop wiki namespace prefixes (w:, wikt:, …).
  text = text.replace(/\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
    const parts = inner.split('|');
    const label = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    return label.replace(/^(?:w|wikipedia|wikt|s|b|c|m|q|v):/i, '');
  });
  // Bold/italic apostrophe runs ('' / ''' / ''''').
  text = text.replace(/'{2,}/g, '');
  // Line breaks → space, then any remaining HTML tags.
  text = text.replace(/<br\s*\/?>/gi, ' ');
  text = text.replace(/<[^>]+>/g, '');
  // HTML entities.
  text = text.replace(/&[a-z#0-9]+;/gi, (e) => HTML_ENTITIES[e.toLowerCase()] ?? e);
  // Collapse whitespace.
  return text.replace(/\s+/g, ' ').trim();
}

/** Drop a single layer of wrapping double/curly quotes the card will re-add itself. */
function stripWrappingQuotes(text: string): string {
  return text.replace(/^["“”]+/, '').replace(/["“”]+$/, '').trim();
}

// Sections that hold links/prose/quotes-about rather than quotes from the work.
const SKIP_SECTION =
  /^(external links?|see also|references?|notes?|sources?|further reading|bibliography|about\b|quotes about\b|misattributed|disputed)/i;

const MIN_LEN = 40;
const MAX_LEN = 280;

type ParsedQuote = { text: string; attr: string };

/**
 * Parse a Wikiquote page's wikitext into quotes. Top-level `*` bullets are quotes;
 * `**` sub-bullets are folded in as attribution/context. Non-quote sections are
 * skipped and only reasonably-sized lines are kept.
 */
export function parseQuotes(wikitext: string): ParsedQuote[] {
  const quotes: ParsedQuote[] = [];
  let current: ParsedQuote | null = null;
  let skipping = false;

  const flush = () => {
    if (current && current.text.length >= MIN_LEN && current.text.length <= MAX_LEN) {
      quotes.push(current);
    }
    current = null;
  };

  for (const raw of wikitext.split('\n')) {
    const line = raw.trim();

    const header = /^(=+)\s*(.*?)\s*=+\s*$/.exec(line);
    if (header) {
      flush();
      skipping = SKIP_SECTION.test(header[2].trim());
      continue;
    }
    if (skipping || !line) continue;

    if (line.startsWith('**')) {
      // Attribution / context sub-bullet for the quote we're building.
      if (current) {
        const attr = stripWrappingQuotes(cleanMarkup(line.replace(/^\*+/, '')));
        if (attr) current.attr = current.attr ? `${current.attr} · ${attr}` : attr;
      }
      continue;
    }
    if (line.startsWith('*')) {
      flush();
      const text = stripWrappingQuotes(cleanMarkup(line.replace(/^\*+/, '')));
      current = { text, attr: '' };
    }
    // Any other line (File links, prose, headers handled above) ends the current run.
    else if (current) {
      flush();
    }
  }
  flush();
  return quotes;
}

// ── Page resolution ──────────────────────────────────────────────────────────

async function search(srsearch: string): Promise<string | null> {
  const data = await fetchJson({ action: 'query', list: 'search', srsearch, srlimit: '1' });
  const hit = data?.query?.search?.[0];
  return hit?.title ?? null;
}

/**
 * Resolve a book title to a Wikiquote page title. Bias toward an `intitle:` match for
 * the work page, then fall back to a plain title search. Returns null when nothing matches.
 */
export async function resolvePage(title: string): Promise<string | null> {
  const trimmed = title.trim();
  if (!trimmed) return null;
  const biased = await search(`intitle:"${trimmed}"`);
  if (biased) return biased;
  return search(trimmed);
}

async function fetchWikitext(pageTitle: string): Promise<string | null> {
  const data = await fetchJson({ action: 'parse', page: pageTitle, prop: 'wikitext' });
  const wikitext = data?.parse?.wikitext;
  return typeof wikitext === 'string' ? wikitext : null;
}

function tagQuotes(parsed: ParsedQuote[], book: Pick<Book, 'title' | 'author'>): Quote[] {
  return parsed.map((q) => ({
    text: q.text,
    bookTitle: book.title,
    bookAuthor: book.author,
    section: q.attr || undefined,
  }));
}

/** Resolve a book → parse its Wikiquote page → tagged quotes. Empty when unresolved. */
export async function fetchBookQuotes(book: Pick<Book, 'title' | 'author'>): Promise<Quote[]> {
  const page = await resolvePage(book.title);
  if (!page) return [];
  const wikitext = await fetchWikitext(page);
  if (!wikitext) return [];
  return tagQuotes(parseQuotes(wikitext), book);
}

// ── Quote of the Day ─────────────────────────────────────────────────────────

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Wikiquote QOTD subpage title for a date, e.g. "June 13, 2026". */
function qotdPageTitle(date: Date): string {
  return `Wikiquote:Quote of the day/${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** Pull a named template field (`| name = …`) up to the next field or template close. */
function templateField(wikitext: string, name: string): string | null {
  const re = new RegExp(`\\|\\s*${name}\\s*=\\s*([\\s\\S]*?)(?=\\n\\s*\\||\\n\\s*\\}\\})`, 'i');
  const m = re.exec(wikitext);
  return m ? m[1] : null;
}

/**
 * Fetch + parse today's Wikiquote "Quote of the day". Its subpage uses a template
 * (`| quote = … | author = …`) distinct from book pages, so it gets its own extractor.
 */
export async function fetchQuoteOfTheDay(date: Date = new Date()): Promise<Quote | null> {
  const wikitext = await fetchWikitext(qotdPageTitle(date));
  if (!wikitext) return null;
  const rawQuote = templateField(wikitext, 'quote');
  if (!rawQuote) return null;
  const text = stripWrappingQuotes(cleanMarkup(rawQuote));
  if (!text) return null;
  const author = templateField(wikitext, 'author');
  return {
    text,
    bookTitle: '',
    bookAuthor: '',
    attr: author ? cleanMarkup(author) : undefined,
  };
}

// ── Caches ───────────────────────────────────────────────────────────────────

type PoolCache = { date: string; sig: string; quotes: Quote[] };
type QotdCache = { date: string; quote: Quote };
type ResolutionCache = Record<string, string | null>;

function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Signature of the library so the pool rebuilds when books are added/removed/renamed. */
function librarySignature(books: Book[]): string {
  return books.map((b) => `${b.id}:${b.title}`).sort().join('|');
}

function normTitle(title: string): string {
  return title.trim().toLowerCase();
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // best-effort cache; a write failure just means we rebuild next time
  }
}

// ── Daily pool building ────────────────────────────────────────────────────────

/**
 * Build the day's quote pool from the library. Reuses the persisted per-book page
 * resolution (including a negative "no page" marker) to avoid re-searching daily.
 * `hadError` flags a network/parse failure so callers can keep the last good cache.
 */
async function buildDailyPool(books: Book[]): Promise<{ quotes: Quote[]; hadError: boolean }> {
  const resolved = (await readJson<ResolutionCache>(RESOLVED_KEY)) ?? {};
  const all: Quote[] = [];
  let hadError = false;
  let resolutionChanged = false;

  for (const book of books) {
    const key = normTitle(book.title);
    let page: string | null | undefined = resolved[key];
    if (page === undefined) {
      try {
        page = await resolvePage(book.title);
        resolved[key] = page; // string title, or null = confirmed no page
        resolutionChanged = true;
      } catch {
        hadError = true;
        continue; // leave unresolved so we retry another day
      }
    }
    if (!page) continue; // no Wikiquote page for this book
    try {
      const wikitext = await fetchWikitext(page);
      if (wikitext) all.push(...tagQuotes(parseQuotes(wikitext), book));
    } catch {
      hadError = true;
    }
  }

  if (resolutionChanged) await writeJson(RESOLVED_KEY, resolved);
  return { quotes: all, hadError };
}

/** Today's Quote of the Day — cached daily, with last-good fallback on failure. */
async function quoteOfTheDayPool(today: string): Promise<Quote[]> {
  const cached = await readJson<QotdCache>(QOTD_KEY);
  if (cached?.date === today && cached.quote) return [cached.quote];
  try {
    const quote = await fetchQuoteOfTheDay();
    if (quote) {
      await writeJson(QOTD_KEY, { date: today, quote } satisfies QotdCache);
      return [quote];
    }
  } catch {
    // fall through to last-good cache
  }
  return cached?.quote ? [cached.quote] : [];
}

/**
 * Entry point for the Reading Now card. Returns today's cached library pool when it
 * matches the current date + library; otherwise rebuilds it. Falls back to the Quote
 * of the Day when the pool is empty (no books / none resolve). On fetch failure the
 * most recent successful cache is retained; if nothing is cached, returns an empty
 * array so the card can hide. Never throws.
 */
export async function getDailyQuotes(books: Book[]): Promise<Quote[]> {
  const today = localDateKey();
  const sig = librarySignature(books);
  const pool = await readJson<PoolCache>(POOL_KEY);

  if (pool?.date === today && pool.sig === sig) {
    return pool.quotes.length ? pool.quotes : quoteOfTheDayPool(today);
  }

  let built: { quotes: Quote[]; hadError: boolean };
  try {
    built = await buildDailyPool(books);
  } catch {
    built = { quotes: [], hadError: true };
  }

  if (built.quotes.length) {
    await writeJson(POOL_KEY, { date: today, sig, quotes: built.quotes } satisfies PoolCache);
    return built.quotes;
  }

  if (built.hadError) {
    // Transient failure — keep the last good pool rather than caching an empty one.
    if (pool?.quotes.length) return pool.quotes;
    return quoteOfTheDayPool(today);
  }

  // Genuinely empty (no books, or none resolve): cache empty for this library/day so
  // we don't re-search all day, and show the Quote of the Day instead.
  await writeJson(POOL_KEY, { date: today, sig, quotes: [] } satisfies PoolCache);
  return quoteOfTheDayPool(today);
}
