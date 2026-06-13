import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { Book, FINISH_PCT } from './books';
import {
  copyEpubIntoLibrary,
  deleteBookFile,
  deleteLocations,
  loadBooks,
  loadReaderPrefs,
  ReaderPrefs,
  saveBooks,
  saveReaderPrefs,
} from './storage';
import { FontSize, ReaderTheme } from '@/theme/tokens';

type LibraryContextValue = {
  books: Book[];
  loading: boolean;
  /** Most recently read (or most recently added) book — drives "Continue Reading". */
  currentBook: Book | undefined;
  getBook: (id: string) => Book | undefined;
  importBook: (srcUri: string, meta: { title: string; author: string }) => Promise<Book>;
  removeBook: (id: string) => Promise<void>;
  setProgress: (id: string, progress: number, locationCfi?: string) => void;
  /** Force-mark a book finished (e.g. the reader reached the last page). */
  markFinished: (id: string) => void;
  markOpened: (id: string) => void;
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

  // Persist whenever the book list changes (after initial load).
  const persist = useCallback((next: Book[]) => {
    setBooks(next);
    void saveBooks(next);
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

  const value = useMemo<LibraryContextValue>(
    () => ({
      books,
      loading,
      currentBook,
      getBook,
      importBook,
      removeBook,
      setProgress,
      markFinished,
      markOpened,
      readerPrefs,
      setReaderPrefs,
    }),
    [books, loading, currentBook, getBook, importBook, removeBook, setProgress, markFinished, markOpened, readerPrefs, setReaderPrefs]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within a LibraryProvider');
  return ctx;
}
