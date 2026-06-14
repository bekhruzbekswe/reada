/**
 * Project Gutenberg book search.
 *
 * Primary source: Gutenberg's OWN OPDS search feed on gutenberg.org — fast (~1.5s) and
 * reliable, since it's PG's own infrastructure. It returns Atom XML; we pull each book's
 * numeric id and construct the EPUB + cover URLs (the same gutenberg.org URLs the download
 * already uses).
 *
 * Fallback: gutendex.com, a third-party JSON mirror. Nicer to parse, but the PUBLIC instance
 * is frequently overloaded (its maintainer literally says "you should run your own server"),
 * so we only reach for it if the OPDS feed fails.
 *
 * Both have timeouts so a hung server surfaces as an error instead of an infinite spinner,
 * and both log each step (see src/lib/log.ts) for debugging. All plain `fetch` — Expo Go–safe.
 */

import { log, warn } from './log';

const GUTENBERG_URL = 'https://www.gutenberg.org';
const GUTENDEX_URL = 'https://gutendex.com';
const EPUB_MIME = 'application/epub+zip';
const COVER_MIME = 'image/jpeg';
/** Keep the network list short and scannable. */
const MAX_RESULTS = 24;
const OPDS_TIMEOUT_MS = 10000;
const GUTENDEX_TIMEOUT_MS = 6000;

export type NetworkBook = {
  /** Stable library key/filename: `g<gutenbergId>` (local imports use `u<timestamp>`). */
  id: string;
  gutenbergId: number;
  title: string;
  author: string;
  /** Direct EPUB download URL (gutenberg.org; 302-redirects to the cached file). */
  epubUrl: string;
  /** Cover thumbnail; may 404 for very old titles (the UI falls back to a placeholder). */
  coverUrl?: string;
  language?: string;
};

/**
 * Combine an optional caller `AbortSignal` (used to cancel a superseded search) with an
 * internal timeout. Either one aborts the request. `done()` clears the timer/listener.
 */
function withTimeout(external: AbortSignal | undefined, ms: number) {
  const ac = new AbortController();
  const onAbort = () => ac.abort();
  const canListen = !!external && typeof external.addEventListener === 'function';
  if (external) {
    if (external.aborted) ac.abort();
    else if (canListen) external.addEventListener('abort', onAbort);
  }
  const timer = setTimeout(() => {
    warn('net', `request timed out after ${ms}ms — aborting`);
    ac.abort();
  }, ms);
  return {
    signal: ac.signal,
    done: () => {
      clearTimeout(timer);
      if (canListen) external!.removeEventListener('abort', onAbort);
    },
  };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .trim();
}

function pick(block: string, re: RegExp): string {
  const m = block.match(re);
  return m ? m[1] : '';
}

/** "Last, First Middle" → "First Middle Last". Anything without a comma is returned as-is. */
function formatAuthor(name?: string): string {
  if (!name) return 'Unknown';
  const comma = name.indexOf(',');
  if (comma === -1) return name.trim();
  const last = name.slice(0, comma).trim();
  const rest = name.slice(comma + 1).trim();
  return rest ? `${rest} ${last}` : last;
}

// ---------------------------------------------------------------------------
// Primary: Gutenberg OPDS (gutenberg.org)
// ---------------------------------------------------------------------------

/** Parse Gutenberg's search OPDS Atom feed into NetworkBooks. */
function parseOpds(xml: string): NetworkBook[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const out: NetworkBook[] = [];
  for (const entry of entries) {
    // Real book entries carry an id like `…/ebooks/1342.opds`; navigation entries
    // (Authors / Subjects / "Books: …") don't match the numeric pattern and are skipped.
    const idm = entry.match(/\/ebooks\/(\d+)/);
    if (!idm) continue;
    const gid = Number(idm[1]);
    if (!gid || out.some((b) => b.gutenbergId === gid)) continue;
    const title = decodeEntities(pick(entry, /<title>([\s\S]*?)<\/title>/)) || 'Untitled';
    // PG puts the author in <content> when there is one; author-less works instead show a
    // "<N> downloads" string there, so treat that as "no author".
    const content = decodeEntities(pick(entry, /<content[^>]*>([\s\S]*?)<\/content>/));
    const author = !content || /^[\d,]+\s+downloads?$/i.test(content) ? 'Unknown' : content;
    out.push({
      id: `g${gid}`,
      gutenbergId: gid,
      title,
      author,
      epubUrl: `${GUTENBERG_URL}/ebooks/${gid}.epub3.images`,
      coverUrl: `${GUTENBERG_URL}/cache/epub/${gid}/pg${gid}.cover.medium.jpg`,
    });
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
}

async function searchViaOpds(query: string, signal?: AbortSignal): Promise<NetworkBook[]> {
  const url = `${GUTENBERG_URL}/ebooks/search.opds/?query=${encodeURIComponent(query)}`;
  const t = withTimeout(signal, OPDS_TIMEOUT_MS);
  const start = Date.now();
  log('opds', 'GET', url);
  try {
    const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/atom+xml' } });
    log('opds', `status ${res.status} (${Date.now() - start}ms)`);
    if (!res.ok) throw new Error(`OPDS HTTP ${res.status}`);
    const xml = await res.text();
    const books = parseOpds(xml);
    log('opds', `parsed ${books.length} books`);
    return books;
  } finally {
    t.done();
  }
}

// ---------------------------------------------------------------------------
// Fallback: Gutendex JSON (gutendex.com)
// ---------------------------------------------------------------------------

type GutendexBook = {
  id: number;
  title: string;
  authors?: { name?: string }[];
  languages?: string[];
  formats?: Record<string, string>;
};

function toNetworkBook(book: GutendexBook): NetworkBook | null {
  const epubUrl = book.formats?.[EPUB_MIME];
  if (!epubUrl) return null; // only surface books we can actually download
  return {
    id: `g${book.id}`,
    gutenbergId: book.id,
    title: book.title?.trim() || 'Untitled',
    author: formatAuthor(book.authors?.[0]?.name),
    epubUrl,
    coverUrl: book.formats?.[COVER_MIME],
    language: book.languages?.[0],
  };
}

async function searchViaGutendex(query: string, signal?: AbortSignal): Promise<NetworkBook[]> {
  const url = `${GUTENDEX_URL}/books/?search=${encodeURIComponent(query)}`;
  const t = withTimeout(signal, GUTENDEX_TIMEOUT_MS);
  const start = Date.now();
  log('gutendex', 'GET', url);
  try {
    const res = await fetch(url, { signal: t.signal });
    log('gutendex', `status ${res.status} (${Date.now() - start}ms)`);
    if (!res.ok) throw new Error(`Gutendex HTTP ${res.status}`);
    const data = (await res.json()) as { results?: GutendexBook[] };
    const books = (data.results ?? [])
      .map(toNetworkBook)
      .filter((b): b is NetworkBook => b !== null)
      .slice(0, MAX_RESULTS);
    log('gutendex', `parsed ${data.results?.length ?? 0} → ${books.length} downloadable`);
    return books;
  } finally {
    t.done();
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Search Project Gutenberg. Tries the fast/reliable Gutenberg OPDS feed first, and falls
 * back to the Gutendex JSON mirror only if that fails. Pass an `AbortSignal` to cancel a
 * superseded request — a cancellation propagates (no fallback); a real failure/timeout does
 * fall through to the next source.
 */
export async function searchBooks(query: string, signal?: AbortSignal): Promise<NetworkBook[]> {
  log('search', `query="${query}"`);
  try {
    const books = await searchViaOpds(query, signal);
    log('search', `done via OPDS: ${books.length} books`);
    return books;
  } catch (err) {
    if (signal?.aborted) {
      log('search', 'cancelled (superseded) — not falling back');
      throw err;
    }
    warn('search', 'OPDS failed → trying Gutendex fallback:', String(err));
  }
  const books = await searchViaGutendex(query, signal);
  log('search', `done via Gutendex fallback: ${books.length} books`);
  return books;
}
