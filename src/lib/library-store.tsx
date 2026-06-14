import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { Book, FINISH_PCT } from './books';
import { NetworkBook } from './gutendex';
import {
  copyEpubIntoLibrary,
  deleteBookFile,
  deleteLocations,
  downloadEpubIntoLibrary,
  loadBooks,
  loadReaderPrefs,
  ReaderPrefs,
  saveBooks,
  saveReaderPrefs,
  writeCoverImage,
} from './storage';
import { FontSize } from '@/theme/tokens';

type LibraryContextValue = {
  books: Book[];
  loading: boolean;
  /** Most recently read (or most recently added) book — drives "Continue Reading". */
  currentBook: Book | undefined;
  getBook: (id: string) => Book | undefined;
  importBook: (srcUri: string, meta: { title: string; author: string }) => Promise<Book>;
  /**
   * Download a Project Gutenberg result into the library (same destination as imports).
   * `genre` (the tapped genre tile, when the user is browsing one) becomes the book's genre;
   * a plain title/author search passes none and the book falls back to a generic label.
   */
  downloadBook: (
    net: NetworkBook,
    onProgress?: (frac: number) => void,
    genre?: string
  ) => Promise<Book>;
  removeBook: (id: string) => Promise<void>;
  /** Delete several books at once — files, locations cache, and records — in one update. */
  removeBooks: (ids: string[]) => Promise<void>;
  setProgress: (id: string, progress: number, locationCfi?: string) => void;
  /** Force-mark a book finished (e.g. the reader reached the last page). */
  markFinished: (id: string) => void;
  markOpened: (id: string) => void;
  /**
   * Record the result of cover/metadata extraction. `dataUrl` is the reader's
   * `getMeta().cover` (or null when no cover). When `meta` is supplied and the book is a
   * fresh import (its author is still the `Imported` placeholder), the placeholder title
   * and author are upgraded to the EPUB's real values. Always marks the book cover-checked.
   */
  recordCover: (
    id: string,
    dataUrl: string | null,
    meta?: { title?: string; author?: string }
  ) => Promise<void>;
  /** First book still awaiting cover extraction — drives the hidden CoverExtractor. */
  pendingCoverBook: Book | undefined;
  readerPrefs: ReaderPrefs;
  setReaderPrefs: (prefs: ReaderPrefs) => void;
};

const DEFAULT_PREFS: ReaderPrefs = { theme: 'light', fontSize: FontSize.readerDefault, lineSpacing: 1.6 };

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [readerPrefs, setReaderPrefsState] = useState<ReaderPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [loaded, prefs] = await Promise.all([loadBooks(), loadReaderPrefs()]);
      if (!alive) return;
      setBooks(loaded);
      if (prefs) setReaderPrefsState({ ...DEFAULT_PREFS, ...prefs });
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const importBook = useCallback(
    async (srcUri: string, meta: { title: string; author: string }) => {
      const book = await copyEpubIntoLibrary(srcUri, meta);
      setBooks((prev) => {
        const next = [book, ...prev];
        void saveBooks(next);
        return next;
      });
      return book;
    },
    []
  );

  const downloadBook = useCallback(
    async (net: NetworkBook, onProgress?: (frac: number) => void, genre?: string) => {
      const book = await downloadEpubIntoLibrary(
        net.epubUrl,
        { id: net.id, title: net.title, author: net.author, genre },
        onProgress
      );
      setBooks((prev) => {
        // Guard against a double-tap racing two downloads of the same id.
        if (prev.some((b) => b.id === book.id)) return prev;
        const next = [book, ...prev];
        void saveBooks(next);
        return next;
      });
      return book;
    },
    []
  );

  const removeBook = useCallback(async (id: string) => {
    setBooks((prev) => {
      const target = prev.find((b) => b.id === id);
      if (target) void deleteBookFile(target);
      void deleteLocations(id);
      const next = prev.filter((b) => b.id !== id);
      void saveBooks(next);
      return next;
    });
  }, []);

  const removeBooks = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setBooks((prev) => {
      for (const book of prev) {
        if (!idSet.has(book.id)) continue;
        void deleteBookFile(book);
        void deleteLocations(book.id);
      }
      const next = prev.filter((b) => !idSet.has(b.id));
      void saveBooks(next);
      return next;
    });
  }, []);

  const setProgress = useCallback((id: string, progress: number, locationCfi?: string) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    setBooks((prev) => {
      let changed = false;
      const next = prev.map((b) => {
        if (b.id !== id) return b;
        const cfi = locationCfi ?? b.locationCfi;
        // Finished is sticky: stamp it the first time we cross the threshold, never clear it.
        const finishedAt = b.finishedAt ?? (clamped >= FINISH_PCT ? Date.now() : undefined);
        if (b.progress === clamped && b.locationCfi === cfi && b.finishedAt === finishedAt) {
          return b; // nothing actually changed — skip the write
        }
        changed = true;
        return { ...b, progress: clamped, locationCfi: cfi, finishedAt };
      });
      if (changed) void saveBooks(next);
      return next;
    });
  }, []);

  const markFinished = useCallback((id: string) => {
    setBooks((prev) => {
      let changed = false;
      const next = prev.map((b) => {
        if (b.id !== id) return b;
        if (b.progress === 100 && b.finishedAt != null) return b;
        changed = true;
        return { ...b, progress: 100, finishedAt: b.finishedAt ?? Date.now() };
      });
      if (changed) void saveBooks(next);
      return next;
    });
  }, []);

  const markOpened = useCallback((id: string) => {
    setBooks((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, lastReadAt: Date.now() } : b));
      void saveBooks(next);
      return next;
    });
  }, []);

  const recordCover = useCallback(
    async (id: string, dataUrl: string | null, meta?: { title?: string; author?: string }) => {
      // Write the image to disk first (async) so the state update is synchronous + clean.
      const coverUri = dataUrl ? await writeCoverImage(id, dataUrl) : null;
      setBooks((prev) => {
        let changed = false;
        const next = prev.map((b) => {
          if (b.id !== id) return b;
          // A fresh user import still carries the `Imported` author placeholder; that's our
          // cue to adopt the EPUB's real title/author. The curated sample (real author) and
          // already-upgraded books keep their metadata.
          const isPlaceholder = b.author === 'Imported';
          const title = meta?.title && isPlaceholder ? meta.title : b.title;
          const author = meta?.author && isPlaceholder ? meta.author : b.author;
          const updated: Book = {
            ...b,
            coverUri: coverUri ?? b.coverUri,
            coverChecked: true,
            title,
            author,
          };
          if (
            b.coverUri === updated.coverUri &&
            b.coverChecked === updated.coverChecked &&
            b.title === updated.title &&
            b.author === updated.author
          ) {
            return b; // nothing changed — skip the write
          }
          changed = true;
          return updated;
        });
        if (changed) void saveBooks(next);
        return next;
      });
    },
    []
  );

  const setReaderPrefs = useCallback((prefs: ReaderPrefs) => {
    setReaderPrefsState(prefs);
    void saveReaderPrefs(prefs);
  }, []);

  const getBook = useCallback((id: string) => books.find((b) => b.id === id), [books]);

  const currentBook = useMemo(() => {
    if (books.length === 0) return undefined;
    return [...books].sort(
      (a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt)
    )[0];
  }, [books]);

  // One at a time: the hidden extractor processes this book, marks it cover-checked, then
  // the next pending book surfaces here. Idle (undefined) once every book is checked.
  const pendingCoverBook = useMemo(
    () => books.find((b) => !b.coverUri && !b.coverChecked),
    [books]
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      books,
      loading,
      currentBook,
      getBook,
      importBook,
      downloadBook,
      removeBook,
      removeBooks,
      setProgress,
      markFinished,
      markOpened,
      recordCover,
      pendingCoverBook,
      readerPrefs,
      setReaderPrefs,
    }),
    [books, loading, currentBook, getBook, importBook, downloadBook, removeBook, removeBooks, setProgress, markFinished, markOpened, recordCover, pendingCoverBook, readerPrefs, setReaderPrefs]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within a LibraryProvider');
  return ctx;
}
