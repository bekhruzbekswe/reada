import { Reader, ReaderProvider, useReader } from '@epubjs-react-native/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Book } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { useFileSystem } from '@/lib/useFileSystem';

const GIVE_UP_MS = 15000;

/**
 * Headless cover/metadata extractor. The reading engine already reads the EPUB's cover and
 * real metadata when a book loads (posted back as `getMeta()`), so to fill covers for books
 * the user hasn't opened we mount a throwaway, off-screen <Reader> for one pending book at a
 * time. When its meta arrives we persist it (and advance to the next pending book); a
 * timeout marks bad/cover-less books checked so the queue never stalls. Renders nothing once
 * every book has been checked. WebView-based, so it stays within the Expo Go constraint.
 */
export function CoverExtractor() {
  const { pendingCoverBook } = useLibrary();
  if (!pendingCoverBook) return null;

  return (
    <View style={styles.offscreen} pointerEvents="none">
      {/* key per book → a fresh reader instance for each extraction */}
      <ReaderProvider key={pendingCoverBook.id}>
        <Extract book={pendingCoverBook} />
      </ReaderProvider>
    </View>
  );
}

function Extract({ book }: { book: Book }) {
  const { recordCover } = useLibrary();
  const { getMeta } = useReader();
  const doneRef = useRef(false);

  // getMeta()'s identity changes when the reader's meta state updates, so this effect
  // re-runs the moment metadata (cover/title/author) arrives — no polling needed.
  useEffect(() => {
    if (doneRef.current) return;
    const meta = getMeta();
    // `cover` is a base64 data URL string in practice (the type also allows ArrayBuffer).
    const cover = typeof meta?.cover === 'string' && meta.cover ? meta.cover : null;
    if (meta && (cover || meta.title || meta.author)) {
      doneRef.current = true;
      void recordCover(book.id, cover, { title: meta.title, author: meta.author });
    }
  }, [getMeta, book.id, recordCover]);

  // Backstop: a corrupt/cover-less EPUB may never report usable meta. Mark it checked so the
  // next pending book surfaces and we don't re-mount a reader for it on every launch.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (doneRef.current) return;
      doneRef.current = true;
      void recordCover(book.id, null);
    }, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [book.id, recordCover]);

  return (
    <Reader src={book.fileUri} fileSystem={useFileSystem} width={120} height={180} enableSwipe={false} />
  );
}

const styles = StyleSheet.create({
  // Real size (the engine needs a viewport to render and read the cover) but parked far
  // off-screen and invisible.
  offscreen: { position: 'absolute', left: -10000, top: 0, width: 120, height: 180, opacity: 0 },
});
