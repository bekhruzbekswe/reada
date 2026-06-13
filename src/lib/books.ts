import { CoverPalette } from '@/theme/tokens';

export type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  /** file:// uri of the .epub copied into app storage */
  fileUri: string;
  /** 0–100 reading progress */
  progress: number;
  /** epub.js CFI of the last-read location, if any */
  locationCfi?: string;
  /** ms epoch — when the book was last opened (drives "Continue Reading"/recency) */
  lastReadAt?: number;
  /** ms epoch — when the book was added */
  addedAt: number;
};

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
