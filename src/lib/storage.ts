import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';

import { Book } from './books';
import { log } from './log';
import { SAMPLE_BOOK, SAMPLE_EPUB_BASE64 } from './sample-book';
import type { ReaderTheme } from '@/theme/tokens';

const BOOKS_KEY = 'reada:books:v1';
const PREFS_KEY = 'reada:reader-prefs:v1';
const LOCATIONS_KEY = (id: string) => `reada:locations:v1:${id}`;
const BOOKS_DIR = `${FS.documentDirectory}books/`;

async function ensureBooksDir(): Promise<void> {
  const info = await FS.getInfoAsync(BOOKS_DIR);
  if (!info.exists) await FS.makeDirectoryAsync(BOOKS_DIR, { intermediates: true });
}

/** Write the bundled sample EPUB to disk and return a seed Book. */
async function writeSample(): Promise<Book> {
  await ensureBooksDir();
  const fileUri = `${BOOKS_DIR}${SAMPLE_BOOK.id}.epub`;
  await FS.writeAsStringAsync(fileUri, SAMPLE_EPUB_BASE64, {
    encoding: FS.EncodingType.Base64,
  });
  return {
    id: SAMPLE_BOOK.id,
    title: SAMPLE_BOOK.title,
    author: SAMPLE_BOOK.author,
    genre: SAMPLE_BOOK.genre,
    fileUri,
    progress: 0,
    addedAt: Date.now(),
  };
}

export async function loadBooks(): Promise<Book[]> {
  const raw = await AsyncStorage.getItem(BOOKS_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as Book[];
    } catch {
      // fall through to reseed on corrupt data
    }
  }
  const seeded = [await writeSample()];
  await saveBooks(seeded);
  return seeded;
}

export async function saveBooks(books: Book[]): Promise<void> {
  await AsyncStorage.setItem(BOOKS_KEY, JSON.stringify(books));
}

/** Copy a picked .epub into app storage and return a new Book (not yet persisted). */
export async function copyEpubIntoLibrary(
  srcUri: string,
  meta: { title: string; author: string; genre?: string }
): Promise<Book> {
  await ensureBooksDir();
  const id = `u${Date.now()}`;
  const fileUri = `${BOOKS_DIR}${id}.epub`;
  await FS.copyAsync({ from: srcUri, to: fileUri });
  return {
    id,
    title: meta.title,
    author: meta.author || 'Unknown',
    genre: meta.genre || 'Imported',
    fileUri,
    progress: 0,
    addedAt: Date.now(),
  };
}

/**
 * Download a remote `.epub` (e.g. a Project Gutenberg URL) into app storage and return a new
 * Book (not yet persisted). `meta.id` is the stable network id (`g<gutenbergId>`), reused as
 * the on-disk filename. `onProgress` receives 0–1 while bytes arrive (when the server reports
 * a size). Uses `createDownloadResumable` from `expo-file-system/legacy` — the default
 * `expo-file-system` export removed it on SDK 54+ (see AGENTS.md gotcha).
 */
export async function downloadEpubIntoLibrary(
  url: string,
  meta: { id: string; title: string; author: string; genre?: string },
  onProgress?: (frac: number) => void
): Promise<Book> {
  await ensureBooksDir();
  const fileUri = `${BOOKS_DIR}${meta.id}.epub`;
  log('download', 'GET', url);
  let lastLoggedPct = -1;
  const task = FS.createDownloadResumable(url, fileUri, {}, (p) => {
    const total = p.totalBytesExpectedToWrite;
    if (total > 0) {
      const frac = p.totalBytesWritten / total;
      onProgress?.(frac);
      const pct = Math.floor(frac * 100);
      if (pct >= lastLoggedPct + 25) {
        lastLoggedPct = pct;
        log('download', `${pct}% (${p.totalBytesWritten}/${total} bytes)`);
      }
    }
  });
  const result = await task.downloadAsync();
  if (!result || result.status < 200 || result.status >= 300) {
    log('download', `failed status=${result?.status ?? 'none'} — cleaning up`);
    try {
      await FS.deleteAsync(fileUri, { idempotent: true });
    } catch {
      // ignore — best-effort cleanup of a partial file
    }
    throw new Error(`Download failed (${result?.status ?? 'no response'})`);
  }
  log('download', `complete status=${result.status} → ${fileUri}`);
  return {
    id: meta.id,
    title: meta.title,
    author: meta.author || 'Unknown',
    genre: meta.genre || 'Gutenberg',
    fileUri,
    progress: 0,
    addedAt: Date.now(),
  };
}

export async function deleteBookFile(book: Book): Promise<void> {
  try {
    await FS.deleteAsync(book.fileUri, { idempotent: true });
  } catch {
    // ignore — file may already be gone
  }
  if (book.coverUri) {
    try {
      await FS.deleteAsync(book.coverUri, { idempotent: true });
    } catch {
      // ignore — cover may already be gone
    }
  }
}

const COVER_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

/**
 * Persist a cover image (a `data:image/…;base64,…` URL, as produced by the reader's
 * `getMeta().cover`) to disk and return its file:// uri. Returns null when the input
 * isn't an image data URL (e.g. empty / no cover), so callers can mark "checked, no cover".
 */
export async function writeCoverImage(id: string, dataUrl: string): Promise<string | null> {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(dataUrl ?? '');
  if (!match) return null;
  const ext = COVER_EXT[match[1].toLowerCase()] ?? 'jpg';
  await ensureBooksDir();
  const fileUri = `${BOOKS_DIR}${id}.cover.${ext}`;
  await FS.writeAsStringAsync(fileUri, match[2], { encoding: FS.EncodingType.Base64 });
  return fileUri;
}

/**
 * epub.js whole-book location table, cached per book. Generating it (`book.locations
 * .generate`) loads every chapter and is slow on large books — and while it runs it starves
 * page navigation. We generate once, cache the serialized table here, and feed it back via
 * the reader's `initialLocations` so later opens skip generation entirely.
 * The value is the raw string from `book.locations.save()` (a JSON array of CFIs).
 */
export async function loadLocations(id: string): Promise<string | null> {
  return AsyncStorage.getItem(LOCATIONS_KEY(id));
}

export async function saveLocations(id: string, locations: string): Promise<void> {
  await AsyncStorage.setItem(LOCATIONS_KEY(id), locations);
}

export async function deleteLocations(id: string): Promise<void> {
  await AsyncStorage.removeItem(LOCATIONS_KEY(id));
}

export type ReaderPrefs = { theme: ReaderTheme; fontSize: number; lineSpacing: number };

export async function loadReaderPrefs(): Promise<ReaderPrefs | null> {
  const raw = await AsyncStorage.getItem(PREFS_KEY);
  return raw ? (JSON.parse(raw) as ReaderPrefs) : null;
}

export async function saveReaderPrefs(prefs: ReaderPrefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
