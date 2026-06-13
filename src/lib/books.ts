import { CoverPalette } from '@/theme/tokens';

export type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  /** file:// uri of the .epub copied into app storage */
  fileUri: string;
  /** file:// uri of the extracted cover image, if the EPUB had one */
  coverUri?: string;
  /** Cover extraction has been attempted (cover found or not) — stops endless retries
   *  on books that genuinely have no cover image. */
  coverChecked?: boolean;
  /** 0–100 whole-book reading progress (current location across the entire book) */
  progress: number;
  /** epub.js CFI of the last-read location, if any */
  locationCfi?: string;
  /** ms epoch — when the book was last opened (drives "Continue Reading"/recency) */
  lastReadAt?: number;
  /** ms epoch — when the book was first finished. Sticky: re-reading never clears it. */
  finishedAt?: number;
  /** ms epoch — when the book was added */
  addedAt: number;
};

/** Whole-book percentage at/above which a book is considered finished. */
export const FINISH_PCT = 99;

/** A book is finished once it's been stamped finished, or (for books saved before
 *  finished-state tracking) once its whole-book progress reached the finish threshold. */
export function isFinished(book: Book): boolean {
  return book.finishedAt != null || book.progress >= FINISH_PCT;
}

/** Started but not finished — drives the Profile "Reading" stat. */
export function isReading(book: Book): boolean {
  return !isFinished(book) && book.progress > 0;
}

/** Deterministic cover color from a book id, so a title always looks the same. */
export function coverFor(id: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return CoverPalette[hash % CoverPalette.length];
}

/** Strip a filename down to a human title (drops extension + common separators). */
export function titleFromFilename(name: string): string {
  return name
    .replace(/\.(epub)$/i, '')
    .replace(/[_]+/g, ' ')
    .trim();
}

export function progressLabel(book: Book, estPages = 300): string {
  const left = Math.max(0, Math.round((estPages * (100 - book.progress)) / 100));
  return `${Math.round(book.progress)}% · ${left} pages left`;
}
