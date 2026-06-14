import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { DownloadButton } from '@/components/DownloadButton';
import { IconChevronRight, IconSearch } from '@/components/icons';
import { Toast, ToastVariant } from '@/components/Toast';
import { BigTitle } from '@/components/ui';
import { Book } from '@/lib/books';
import { searchBooks, NetworkBook } from '@/lib/gutendex';
import { log } from '@/lib/log';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Screen } from '@/theme/tokens';

const GENRES = [
  { name: 'Classics', color: '#3a4452' },
  { name: 'Romance', color: '#9c6f72' },
  { name: 'Mystery', color: '#2f4a3a' },
  { name: 'Horror', color: '#5a1f1c' },
  { name: 'Poetry', color: '#43314f' },
  { name: 'Adventure', color: '#7a3a1d' },
];

/** Min query length before we hit the network (avoids noisy 1-char searches). */
const NET_MIN_CHARS = 2;
const DEBOUNCE_MS = 400;
/** How long the full 100% ring lingers before it cross-fades to the done chevron. */
const DONE_HOLD_MS = 1000;

type ToastState = { variant: ToastVariant; title: string; message: string } | null;

export default function SearchScreen() {
  const { books, downloadBook } = useLibrary();
  const router = useRouter();
  const [query, setQuery] = useState('');

  // Network search state.
  const [netBooks, setNetBooks] = useState<NetworkBook[]>([]);
  const [netLoading, setNetLoading] = useState(false);
  const [netError, setNetError] = useState(false);
  // Per-row download progress (0–100); absent = idle.
  const [downloading, setDownloading] = useState<Record<string, number>>({});
  // Network covers that failed to load (e.g. 404) — fall back to the placeholder.
  const [coverFailed, setCoverFailed] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastState>(null);
  // Snapshot of which books we owned when the current results arrived. The Gutenberg list is
  // filtered against THIS, not live ownership, so a book you download stays put in the list
  // (marked done) instead of vanishing under you — it's only dropped on the next search.
  const [ownedAtFetch, setOwnedAtFetch] = useState<Set<string>>(new Set());
  const booksRef = useRef(books);
  booksRef.current = books;

  const q = query.trim().toLowerCase();
  const qNet = query.trim();

  const localResults = useMemo(
    () => (q ? books.filter((b) => `${b.title} ${b.author} ${b.genre}`.toLowerCase().includes(q)) : []),
    [q, books]
  );
  const ownedIds = useMemo(() => new Set(books.map((b) => b.id)), [books]);
  const netIds = useMemo(() => new Set(netBooks.map((n) => n.id)), [netBooks]);

  // Network rows to show: results we didn't already own when they loaded. Books owned at
  // fetch time live under My Library instead. A book downloaded after the fetch stays in the
  // list (it wasn't in the snapshot) and shows the done chevron until the next search.
  const netToShow = useMemo(
    () => netBooks.filter((n) => !ownedAtFetch.has(n.id)),
    [netBooks, ownedAtFetch]
  );

  // "My Library" results: local title/author/genre matches, plus any book we already own
  // that Gutenberg also returns for this query (a book can belong to several genres, so we
  // surface it here even when its stored genre doesn't literally contain the term). Anything
  // currently shown in the Gutenberg list above is removed, so each book sits in exactly one
  // section — a freshly downloaded book stays in the list (done) and only surfaces here on
  // the next search.
  const libraryResults = useMemo(() => {
    if (!q) return [];
    const inGutenbergList = new Set(netToShow.map((n) => n.id));
    const byId = new Map<string, Book>();
    for (const b of localResults) byId.set(b.id, b);
    for (const b of books) if (netIds.has(b.id)) byId.set(b.id, b);
    for (const id of inGutenbergList) byId.delete(id);
    return [...byId.values()];
  }, [q, localResults, books, netIds, netToShow]);

  // Debounced Gutenberg search; aborts the in-flight request when the query changes.
  useEffect(() => {
    if (qNet.length < NET_MIN_CHARS) {
      setNetBooks([]);
      setNetLoading(false);
      setNetError(false);
      return;
    }
    const controller = new AbortController();
    setNetLoading(true);
    setNetError(false);
    const timer = setTimeout(() => {
      log('search-screen', `firing search for "${qNet}"`);
      searchBooks(qNet, controller.signal)
        .then((res) => {
          setNetBooks(res);
          // Freeze "what we own" as of this result set, so later downloads don't reflow it.
          setOwnedAtFetch(new Set(booksRef.current.map((b) => b.id)));
          setNetLoading(false);
        })
        .catch((err) => {
          if (controller.signal.aborted) {
            log('search-screen', 'ignored superseded request');
            return; // superseded — ignore
          }
          log('search-screen', 'search failed:', String(err));
          setNetBooks([]);
          setNetError(true);
          setNetLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [qNet]);

  const open = (b: Book) => router.push({ pathname: '/reader/[id]', params: { id: b.id } });

  const onDownload = useCallback(
    async (net: NetworkBook) => {
      if (downloading[net.id] != null) return; // already downloading
      // If the user is browsing a known genre tile, tag the book with that clean genre;
      // otherwise downloadBook derives one from the book's Gutenberg subjects.
      const genreHint = GENRES.find(
        (g) => g.name.toLowerCase() === query.trim().toLowerCase()
      )?.name;
      log('download', `start "${net.title}"${genreHint ? ` [genre=${genreHint}]` : ''} → ${net.epubUrl}`);
      setDownloading((d) => ({ ...d, [net.id]: 0 }));
      try {
        await downloadBook(
          net,
          (frac) => setDownloading((d) => ({ ...d, [net.id]: Math.round(frac * 100) })),
          genreHint
        );
        log('download', `done "${net.title}"`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setToast({ variant: 'success', title: 'Downloaded', message: net.title });
        // Show the full ring at 100% briefly before it flips to the done chevron.
        setDownloading((d) => ({ ...d, [net.id]: 100 }));
        await new Promise((resolve) => setTimeout(resolve, DONE_HOLD_MS));
      } catch (err) {
        log('download', `failed "${net.title}":`, String(err));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setToast({
          variant: 'error',
          title: 'Couldn’t download that book',
          message: 'Check your connection and try again.',
        });
      } finally {
        // Clearing the progress entry lets the row settle into its done state (the chevron),
        // which DownloadButton cross-fades in place — the row stays put until the next search.
        setDownloading((d) => {
          const next = { ...d };
          delete next[net.id];
          return next;
        });
      }
    },
    [downloading, downloadBook, query]
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <BigTitle style={{ marginTop: 8 }}>Search</BigTitle>

        <View style={styles.field}>
          <IconSearch size={18} color={Colors.gray} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Title or author"
            placeholderTextColor={Colors.gray}
            style={styles.input}
            autoCorrect={false}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Text style={styles.clear}>×</Text>
            </Pressable>
          ) : null}
        </View>

        {q ? (
          <View style={{ marginTop: 22 }}>
            {/* My Library */}
            <Text style={styles.sectionTitle}>My Library</Text>
            {libraryResults.length > 0 ? (
              libraryResults.map((b) => (
                <Pressable key={b.id} onPress={() => open(b)} style={styles.resultRow}>
                  <BookCover book={b} width={46} height={69} radius={5} titleSize={9} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={styles.resultTitle}>
                      {b.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.resultAuthor}>
                      {b.author}
                    </Text>
                    <Text style={styles.resultGenre}>{b.genre}</Text>
                  </View>
                  <View style={styles.chevronSlot}>
                    <IconChevronRight size={20} color={Colors.grayFaint} />
                  </View>
                </Pressable>
              ))
            ) : (
              <Text style={styles.emptyLine}>Nothing in your library matches.</Text>
            )}

            {/* From Project Gutenberg */}
            <Text style={[styles.sectionTitle, { marginTop: 26 }]}>From Project Gutenberg</Text>
            {qNet.length < NET_MIN_CHARS ? (
              <Text style={styles.emptyLine}>Keep typing to search free books…</Text>
            ) : netLoading ? (
              <View style={styles.netStatusRow}>
                <ActivityIndicator color={Colors.accent} />
                <Text style={styles.emptyLine}>Searching free books…</Text>
              </View>
            ) : netError ? (
              <Text style={styles.emptyLine}>Couldn’t reach the library. Check your connection.</Text>
            ) : netToShow.length === 0 ? (
              <Text style={styles.emptyLine}>
                {netBooks.length > 0
                  ? 'You already have these in your library.'
                  : 'No free books found.'}
              </Text>
            ) : (
              netToShow.map((net) => {
                const pct = downloading[net.id];
                const owned = ownedIds.has(net.id);
                return (
                  <View key={net.id} style={styles.resultRow}>
                    {net.coverUrl && !coverFailed.has(net.id) ? (
                      <Image
                        source={{ uri: net.coverUrl }}
                        style={styles.netCover}
                        onError={() => setCoverFailed((s) => new Set(s).add(net.id))}
                      />
                    ) : (
                      <View style={[styles.netCover, styles.netCoverFallback]}>
                        <Text style={styles.netCoverInitial}>{net.title.charAt(0)}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={styles.resultTitle}>
                        {net.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.resultAuthor}>
                        {net.author}
                      </Text>
                    </View>

                    {pct != null ? (
                      <DownloadButton state="downloading" progress={pct} />
                    ) : owned ? (
                      <DownloadButton state="done" />
                    ) : (
                      <DownloadButton state="idle" onPress={() => onDownload(net)} />
                    )}
                  </View>
                );
              })
            )}
          </View>
        ) : (
          <View style={{ marginTop: 26 }}>
            <Text style={styles.browseTitle}>Browse Genres</Text>
            <View style={styles.genreGrid}>
              {GENRES.map((g) => (
                <Pressable
                  key={g.name}
                  onPress={() => setQuery(g.name)}
                  style={[styles.genreTile, { backgroundColor: g.color }]}>
                  <Text style={styles.genreName}>{g.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {toast ? (
        <Toast
          style={styles.toast}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Screen.padX, paddingTop: 6, paddingBottom: 30 },
  field: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: Colors.field,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 16, color: Colors.ink, padding: 0 },
  clear: { color: Colors.grayFaint, fontSize: 18 },

  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Colors.grayLight,
    marginBottom: 6,
  },
  emptyLine: { fontSize: 14, color: Colors.grayFaint, paddingVertical: 10 },
  netStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  resultRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.hairLight,
  },
  resultTitle: { fontSize: 16, fontWeight: '600', color: Colors.ink },
  resultAuthor: { fontSize: 13, color: Colors.gray, marginTop: 2 },
  resultGenre: { fontSize: 12, color: Colors.accent, marginTop: 3 },

  netCover: { width: 46, height: 69, borderRadius: 5, backgroundColor: Colors.card },
  netCoverFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.accentDeep },
  netCoverInitial: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: '#f2e9c9' },
  // Same 40-wide footprint as the network row's DownloadButton, so both rows' chevrons align.
  chevronSlot: { width: 40, alignItems: 'center', justifyContent: 'center' },

  browseTitle: { fontSize: 21, fontWeight: '700', letterSpacing: -0.3, color: Colors.ink, marginBottom: 16 },
  genreGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  genreTile: {
    width: '48.5%',
    height: 92,
    borderRadius: 16,
    padding: 16,
    justifyContent: 'flex-end',
  },
  genreName: { fontFamily: Fonts.serifSemiBold, fontSize: 19, color: '#fff' },

  toast: { position: 'absolute', left: Screen.padX, right: Screen.padX, bottom: 16 },
});
