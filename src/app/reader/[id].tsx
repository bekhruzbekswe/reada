import { Reader, ReaderProvider, Theme, useReader } from '@epubjs-react-native/core';
import { Newsreader_400Regular, Newsreader_400Regular_Italic } from '@expo-google-fonts/newsreader';
import { Asset } from 'expo-asset';
import { BlurView } from 'expo-blur';
import * as FS from 'expo-file-system/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconChevronLeft } from '@/components/icons';
import { useLibrary } from '@/lib/library-store';
import { loadLocations, saveLocations } from '@/lib/storage';
import { useFileSystem } from '@/lib/useFileSystem';
import { FontSize, ReaderTheme, ReaderThemes } from '@/theme/tokens';

const CHROME_FADE_MS = 3500;
const MAX_COLUMN = 640; // cap the reading column on large screens (keeps ~65–70 chars/line)
// Newsreader (the app's brand serif) first; falls back to the system reading serif
// (New York on iOS) then Georgia if the embedded font fails to load.
const FONT_STACK = "'Newsreader', ui-serif, 'New York', Georgia, 'Times New Roman', serif";

/** Build an epub.js theme (CSS map) from our reader-theme tokens. */
function buildTheme(t: ReaderTheme, lineHeight: number): Theme {
  const c = ReaderThemes[t];
  return {
    body: { background: c.bg, 'font-family': FONT_STACK },
    p: {
      color: `${c.text} !important`,
      'font-family': `${FONT_STACK} !important`,
      'line-height': `${lineHeight} !important`,
      'text-align': 'left !important', // ragged-right reads best on a narrow column
      hyphens: 'auto',
      '-webkit-hyphens': 'auto',
      'overflow-wrap': 'break-word',
    },
    span: { color: `${c.text} !important` },
    li: { color: `${c.text} !important`, 'text-align': 'left !important' },
    h1: { color: `${c.text} !important`, 'font-family': `${FONT_STACK} !important` },
    h2: { color: `${c.sub} !important`, 'font-family': `${FONT_STACK} !important` },
    a: { color: `${c.text} !important` },
    '::selection': { background: 'rgba(31,138,91,0.25)' },
  };
}

// Discrete line-spacing presets, shown as icon options like Apple Books.
const LINE_SPACINGS = [
  { value: 1.4, gap: 3 },
  { value: 1.6, gap: 5 },
  { value: 1.85, gap: 8 },
] as const;

/** Three stacked rules whose gap previews the spacing. */
function LineSpacingGlyph({ gap, color }: { gap: number; color: string }) {
  return (
    <View style={{ gap, alignItems: 'center' }}>
      <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: color }} />
      <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: color }} />
      <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: color }} />
    </View>
  );
}

export default function ReaderRoute() {
  return (
    <ReaderProvider>
      <ReaderScreen />
    </ReaderProvider>
  );
}

function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { getBook, setProgress, markFinished, markOpened, recordCover, readerPrefs, setReaderPrefs } = useLibrary();
  const { changeTheme, changeFontSize, goNext, goPrevious, goToLocation, injectJavascript, getMeta } = useReader();

  const book = getBook(id);

  const [ready, setReady] = useState(false);
  const [showChrome, setShowChrome] = useState(true);
  const [showType, setShowType] = useState(false);
  const [theme, setTheme] = useState<ReaderTheme>(readerPrefs.theme);
  const [fontSize, setFontSize] = useState(readerPrefs.fontSize);
  const [lineSpacing, setLineSpacing] = useState(readerPrefs.lineSpacing);
  const [fontReady, setFontReady] = useState(false);
  // Cached whole-book location table (epub.js). We load it before mounting <Reader> and pass
  // it as `initialLocations` so the reader skips the slow generate() pass — which otherwise
  // never finishes on large books and starves page navigation (next() stops relocating).
  const [locs, setLocs] = useState<{ ready: boolean; value?: string }>({ ready: false });
  const [page, setPage] = useState({ current: 0, total: 0 });
  // Cover the page while we settle the resume position (see the restore effect): epub.js
  // lands a CFI a page or two off if it's displayed before the font/theme reflow, so we
  // re-navigate after layout settles and only reveal once we're on the right page.
  const [restoring, setRestoring] = useState(Boolean(book?.locationCfi));
  // Measured heights of the top/bottom chrome bars, so the text sits between them
  // and is never hidden behind a bar. Seeded with estimates to avoid a first-frame jump.
  const [bars, setBars] = useState({ top: insets.top + 46, bottom: insets.bottom + 56 });

  const chromeOpacity = useRef(new Animated.Value(1)).current;
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stable prop identities for <Reader>. Its internal load effect lists `defaultTheme`
  // and friends as dependencies, so a fresh object/string each render = infinite loop.
  // Live theme/font changes go through changeTheme()/changeFontSize() instead.
  const defaultThemeRef = useRef<Theme | null>(null);
  if (!defaultThemeRef.current) defaultThemeRef.current = buildTheme(readerPrefs.theme, readerPrefs.lineSpacing);
  const initialLocationRef = useRef(book?.locationCfi);
  // Restore gating. Saving is enabled — and the cover lifted — only once BOTH the resume snap
  // has settled AND the whole-book location table is available. A freshly-imported book has to
  // generate that table first, and while it does epub.js can't paginate (next() is a no-op),
  // so reading would be silently lost; we hold the page covered until it's ready.
  const savingEnabledRef = useRef(false);
  const snapDoneRef = useRef(false);
  const locationsReadyRef = useRef(false);
  const fontCssRef = useRef<string | null>(null);
  const fontInjectedRef = useRef(false);

  const t = ReaderThemes[theme];

  // Enable saving + reveal the page once the resume snap and the location table are both ready.
  const finishRestore = useCallback(() => {
    if (savingEnabledRef.current) return;
    if (!snapDoneRef.current || !locationsReadyRef.current) return;
    savingEnabledRef.current = true;
    setRestoring(false);
  }, []);

  useEffect(() => {
    if (book) markOpened(book.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  // Opportunistic cover capture: the reader already extracts the cover, so if this book
  // doesn't have one saved yet, persist it the moment meta arrives (getMeta's identity
  // changes when meta updates). Cover only — don't rewrite a title the user is reading.
  useEffect(() => {
    if (!book || book.coverUri) return;
    const cover = getMeta()?.cover;
    if (typeof cover === 'string' && cover) void recordCover(book.id, cover);
  }, [getMeta, book, recordCover]);

  // Load the cached location table before the reader mounts (it's only read at mount time).
  // Cache hit → the table is ready immediately and navigation works at once. Cache miss → a
  // cold open: cover the page while epub.js generates the table (see finishRestore gating).
  useEffect(() => {
    let alive = true;
    loadLocations(id).then((value) => {
      if (!alive) return;
      if (value) {
        locationsReadyRef.current = true;
        finishRestore();
      } else {
        setRestoring(true);
      }
      setLocs({ ready: true, value: value ?? undefined });
    });
    return () => {
      alive = false;
    };
  }, [id, finishRestore]);

  // Anti-stuck backstop: if the index never reports ready (corrupt book, etc.), reveal the
  // page and enable saving anyway after a generous wait so the reader is never frozen.
  useEffect(() => {
    const timer = setTimeout(() => {
      snapDoneRef.current = true;
      locationsReadyRef.current = true;
      finishRestore();
    }, 30000);
    return () => clearTimeout(timer);
  }, [finishRestore]);

  // Load the app's bundled Newsreader TTFs as base64 (no extra bundle weight — these
  // assets already ship for the UI), to embed in the reader's WebView.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [reg, ital] = await Promise.all([
          Asset.fromModule(Newsreader_400Regular).downloadAsync(),
          Asset.fromModule(Newsreader_400Regular_Italic).downloadAsync(),
        ]);
        const [regB64, italB64] = await Promise.all([
          FS.readAsStringAsync(reg.localUri || reg.uri, { encoding: FS.EncodingType.Base64 }),
          FS.readAsStringAsync(ital.localUri || ital.uri, { encoding: FS.EncodingType.Base64 }),
        ]);
        if (!alive) return;
        fontCssRef.current =
          `@font-face{font-family:'Newsreader';font-style:normal;font-weight:400;src:url(data:font/ttf;base64,${regB64}) format('truetype');}` +
          `@font-face{font-family:'Newsreader';font-style:italic;font-weight:400;src:url(data:font/ttf;base64,${italB64}) format('truetype');}`;
        setFontReady(true);
      } catch {
        // Font embed is best-effort; the reader falls back to New York / Georgia.
        // Still flag "ready" so the restore pipeline below isn't blocked on the font.
        if (alive) setFontReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Inject the @font-face into every section once the book is ready and the font is loaded.
  const injectFont = useCallback(() => {
    if (fontInjectedRef.current || !fontCssRef.current) return;
    fontInjectedRef.current = true;
    const js = `(function(){try{var css=${JSON.stringify(fontCssRef.current)};var add=function(c){try{var d=c&&c.document;if(d&&d.head&&!d.getElementById('reada-font')){var s=d.createElement('style');s.id='reada-font';s.appendChild(d.createTextNode(css));d.head.appendChild(s);}}catch(e){}};if(window.rendition){try{rendition.hooks.content.register(add);}catch(e){}try{(rendition.getContents()||[]).forEach(add);}catch(e){}}}catch(e){}true;})();`;
    injectJavascript(js);
  }, [injectJavascript]);

  // Once the book is rendered and the font is loaded: embed the font, then resume to the
  // exact saved page. epub.js paginates a CFI under whatever font/metrics are active when
  // display() runs, so a CFI shown before our Newsreader @font-face reflows the text lands
  // a page or two behind (a known epub.js bug). The fix is to re-navigate to the saved CFI
  // *after* the reflow has settled; we re-issue it twice to ride out variable web-font
  // application time, keep the page hidden until then, and only persist once we're settled.
  useEffect(() => {
    if (!ready || !fontReady) return;
    injectFont();
    const cfi = initialLocationRef.current;
    if (!cfi) {
      snapDoneRef.current = true;
      finishRestore();
      return;
    }
    // Re-navigate to the saved CFI a few times as the font/theme reflow settles (a CFI shown
    // before styles load lands a page early — known epub.js bug), then mark the snap done.
    const timers = [250, 700].map((ms) => setTimeout(() => goToLocation(cfi), ms));
    timers.push(
      setTimeout(() => {
        goToLocation(cfi);
        snapDoneRef.current = true;
        finishRestore();
      }, 1150)
    );
    return () => timers.forEach(clearTimeout);
  }, [ready, fontReady, injectFont, goToLocation, finishRestore]);

  // Animate chrome opacity whenever visibility changes.
  useEffect(() => {
    Animated.timing(chromeOpacity, {
      toValue: showChrome ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [showChrome, chromeOpacity]);

  const armFade = useCallback(() => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => {
      setShowChrome((s) => (showTypeRef.current ? s : false));
    }, CHROME_FADE_MS);
  }, []);

  // keep a ref to showType so the fade timer reads the latest value
  const showTypeRef = useRef(showType);
  useEffect(() => {
    showTypeRef.current = showType;
  }, [showType]);

  useEffect(() => {
    armFade();
    return () => {
      if (fadeTimer.current) clearTimeout(fadeTimer.current);
    };
  }, [armFade]);

  const revealChrome = useCallback(() => {
    setShowChrome(true);
    armFade();
  }, [armFade]);

  const toggleChrome = useCallback(() => {
    setShowType(false);
    setShowChrome((s) => {
      const next = !s;
      if (next) armFade();
      else if (fadeTimer.current) clearTimeout(fadeTimer.current);
      return next;
    });
  }, [armFade]);

  const turn = useCallback(
    (dir: 'next' | 'prev') => {
      setShowType(false);
      if (dir === 'next') goNext();
      else goPrevious();
      if (showChrome) armFade();
    },
    [goNext, goPrevious, showChrome, armFade]
  );

  const applyTheme = useCallback(
    (next: ReaderTheme) => {
      setTheme(next);
      changeTheme(buildTheme(next, lineSpacing));
      setReaderPrefs({ theme: next, fontSize, lineSpacing });
    },
    [changeTheme, fontSize, lineSpacing, setReaderPrefs]
  );

  const applyFont = useCallback(
    (next: number) => {
      const clamped = Math.max(FontSize.readerMin, Math.min(FontSize.readerMax, next));
      setFontSize(clamped);
      changeFontSize(`${clamped}px`);
      setReaderPrefs({ theme, fontSize: clamped, lineSpacing });
    },
    [changeFontSize, theme, lineSpacing, setReaderPrefs]
  );

  const applyLineSpacing = useCallback(
    (next: number) => {
      const clamped = Math.max(1.3, Math.min(2.0, Math.round(next * 10) / 10));
      setLineSpacing(clamped);
      changeTheme(buildTheme(theme, clamped));
      setReaderPrefs({ theme, fontSize, lineSpacing: clamped });
    },
    [changeTheme, theme, fontSize, setReaderPrefs]
  );

  const openType = useCallback(() => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    setShowChrome(true);
    setShowType((s) => !s);
  }, []);

  if (!book) {
    return (
      <View style={[styles.fill, { backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: '#8a8a8e' }}>Book not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 12 }}>
          <Text style={{ color: '#1f8a5b', fontWeight: '600' }}>Back to Library</Text>
        </Pressable>
      </View>
    );
  }

  const pagesLeft = Math.max(0, page.total - page.current);
  const progressW = page.total > 0 ? `${(page.current / page.total) * 100}%` : '0%';

  // Inset the reading area so the text sits entirely between the two bars
  // (never behind them) with a small breathing gap, plus side margins.
  const padX = 22;
  const GAP = 3;
  const contentTop = bars.top + GAP;
  const contentBottom = bars.bottom + GAP;
  // Cap and center the reading column so lines don't get too long on iPad/landscape.
  const colW = Math.min(width - padX * 2, MAX_COLUMN);
  const sideInset = Math.round((width - colW) / 2);
  const spacingIdx = LINE_SPACINGS.reduce(
    (best, ls, i) =>
      Math.abs(ls.value - lineSpacing) < Math.abs(LINE_SPACINGS[best].value - lineSpacing) ? i : best,
    0
  );

  const onTopLayout = (e: { nativeEvent: { layout: { height: number } } }) => {
    const h = e.nativeEvent.layout.height;
    setBars((b) => (Math.round(b.top) === Math.round(h) ? b : { ...b, top: h }));
  };
  const onBottomLayout = (e: { nativeEvent: { layout: { height: number } } }) => {
    const h = e.nativeEvent.layout.height;
    setBars((b) => (Math.round(b.bottom) === Math.round(h) ? b : { ...b, bottom: h }));
  };

  return (
    <View style={[styles.fill, { backgroundColor: t.bg }]}>
      <View style={{ position: 'absolute', top: contentTop, bottom: contentBottom, left: sideInset, right: sideInset }}>
        {locs.ready ? (
        <Reader
          src={book.fileUri}
          fileSystem={useFileSystem}
          width={colW}
          height={height - contentTop - contentBottom}
          flow="paginated"
          enableSwipe={false}
          defaultTheme={defaultThemeRef.current!}
          initialLocation={initialLocationRef.current}
          initialLocations={locs.value as unknown as string[] | undefined}
          onLocationsReady={(_epubKey, locations) => {
            // Fired only on a cold open (generation ran). Cache the table so the next open
            // skips generation — which is what unblocks page navigation on big books — and
            // mark the index ready so the cold-open cover lifts and saving begins.
            const serialized = typeof locations === 'string' ? locations : JSON.stringify(locations);
            void saveLocations(id, serialized);
            locationsReadyRef.current = true;
            finishRestore();
          }}
          onReady={() => {
            setReady(true);
            changeFontSize(`${fontSize}px`);
            changeTheme(buildTheme(theme, lineSpacing));
          }}
          onLocationChange={(totalLocations, location, progress) => {
            const displayed = location?.start?.displayed;
            if (displayed) setPage({ current: displayed.page, total: displayed.total });
            const cfi = location?.start?.cfi ?? location?.end?.cfi;
            // Ignore the relocations fired while we're still snapping to the resume point —
            // they're transient and would drift the saved position backwards.
            if (!savingEnabledRef.current) return;
            // `progress` is a whole-book percent (0–100), trustworthy only once epub.js has
            // built its location table (totalLocations > 0). Before then keep the stored
            // percent so a resumed book isn't knocked back to 0%.
            const pct =
              totalLocations > 0
                ? Math.max(0, Math.min(100, Math.round(progress)))
                : getBook(id)?.progress ?? 0;
            setProgress(id, pct, cfi);
          }}
          onFinish={() => markFinished(id)}
        />
        ) : null}
      </View>

      {/* Cover the page until the resume snap settles and the index is ready. The book bg
          makes a warm open read as a normal load; on a cold open (no cached index yet) we
          show "Preparing book…" since generation can take a few seconds. It absorbs taps so
          a page-turn can't fight the resume or be lost mid-generation; top chrome stays above. */}
      {restoring ? (
        <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: t.bg }]}>
          {locs.ready && !locs.value ? (
            <Text style={[styles.preparing, { color: t.sub }]}>Preparing book…</Text>
          ) : null}
        </View>
      ) : null}

      {/* Tap zones: left = prev, center = toggle chrome, right = next */}
      <Pressable
        onPress={() => turn('prev')}
        style={[styles.zone, { left: 0, width: '28%', top: contentTop, bottom: contentBottom }]}
      />
      <Pressable
        onPress={toggleChrome}
        style={[styles.zone, { left: '28%', width: '44%', top: contentTop, bottom: contentBottom }]}
      />
      <Pressable
        onPress={() => turn('next')}
        style={[styles.zone, { right: 0, width: '28%', top: contentTop, bottom: contentBottom }]}
      />

      {/* Top chrome */}
      <Animated.View
        onLayout={onTopLayout}
        pointerEvents={showChrome ? 'auto' : 'none'}
        style={[styles.topChrome, { opacity: chromeOpacity, paddingTop: insets.top + 6, borderBottomColor: t.track }]}>
        <BlurView intensity={26} tint={theme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.chrome }]} />
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} style={styles.topSide} hitSlop={8}>
            <IconChevronLeft color={t.text} />
            <Text style={[styles.backLabel, { color: t.text }]}>Library</Text>
          </Pressable>
          <Text numberOfLines={1} style={[styles.readerTitle, { color: t.text }]}>
            {book.title}
          </Text>
          <Pressable onPress={openType} style={[styles.topSide, { justifyContent: 'flex-end' }]} hitSlop={8}>
            <Text style={[styles.aaSmall, { color: t.text }]}>A</Text>
            <Text style={[styles.aaLarge, { color: t.text }]}>A</Text>
          </Pressable>
        </View>
      </Animated.View>

      {/* Bottom chrome */}
      <Animated.View
        onLayout={onBottomLayout}
        pointerEvents={showChrome && !showType ? 'auto' : 'none'}
        style={[styles.bottomChrome, { opacity: showType ? 0 : chromeOpacity, paddingBottom: insets.bottom + 10, borderTopColor: t.track }]}>
        <BlurView intensity={26} tint={theme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.chrome }]} />
        <View style={[styles.track, { backgroundColor: t.track }]}>
          <View style={[styles.trackFill, { width: progressW as `${number}%`, backgroundColor: t.sub }]} />
        </View>
        <Text style={[styles.pageLabel, { color: t.sub }]}>
          {ready && !restoring ? `Page ${page.current} of ${page.total} · ${pagesLeft} pages left in chapter` : 'Loading…'}
        </Text>
      </Animated.View>

      {/* Type panel */}
      {showType ? (
        <View style={[styles.typePanel, { paddingBottom: insets.bottom + 30, borderTopColor: t.track }]}>
          <BlurView intensity={36} tint={theme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.chrome }]} />
          <View style={styles.typeHeader}>
            <Text style={[styles.typeTitle, { color: t.text }]}>Display</Text>
            <Pressable onPress={() => setShowType(false)} hitSlop={10}>
              <Text style={{ color: t.sub, fontSize: 20 }}>×</Text>
            </Pressable>
          </View>
          <View style={styles.fontRow}>
            <Pressable onPress={() => applyFont(fontSize - 1)} style={[styles.fontBtn, { backgroundColor: t.track }]}>
              <Text style={[styles.fontBtnText, { color: t.text }]}>A−</Text>
            </Pressable>
            <Pressable onPress={() => applyFont(fontSize + 1)} style={[styles.fontBtn, { backgroundColor: t.track }]}>
              <Text style={[styles.fontBtnText, { color: t.text }]}>A+</Text>
            </Pressable>
          </View>
          <View style={styles.themeRow}>
            {LINE_SPACINGS.map((ls, i) => (
              <Pressable
                key={ls.value}
                onPress={() => applyLineSpacing(ls.value)}
                style={[styles.themeSwatch, { backgroundColor: t.track, borderColor: spacingIdx === i ? '#1f8a5b' : 'transparent' }]}>
                <LineSpacingGlyph gap={ls.gap} color={t.text} />
              </Pressable>
            ))}
          </View>
          <View style={styles.themeRow}>
            {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((th) => (
              <Pressable
                key={th}
                onPress={() => applyTheme(th)}
                style={[
                  styles.themeSwatch,
                  {
                    backgroundColor: ReaderThemes[th].bg,
                    borderColor: theme === th ? '#1f8a5b' : 'transparent',
                  },
                ]}>
                <Text style={{ fontFamily: 'Georgia', fontSize: 19, color: ReaderThemes[th].text }}>Aa</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { zIndex: 5, alignItems: 'center', justifyContent: 'center' },
  preparing: { fontSize: 14 },
  zone: { position: 'absolute', zIndex: 4 },
  topChrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 6,
    paddingHorizontal: 20,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  topSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  backLabel: { fontSize: 15 },
  readerTitle: { flexShrink: 1, fontSize: 13, fontWeight: '600', opacity: 0.8, textAlign: 'center', maxWidth: 180 },
  aaSmall: { fontSize: 14, fontWeight: '600' },
  aaLarge: { fontSize: 21, fontWeight: '600' },
  bottomChrome: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 6,
    paddingHorizontal: 30,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  track: { height: 3, borderRadius: 2, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 2 },
  pageLabel: { fontSize: 12, textAlign: 'center', marginTop: 6 },
  typePanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 8,
    paddingHorizontal: 22,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  typeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typeTitle: { fontSize: 15, fontWeight: '600' },
  fontRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  fontBtn: { flex: 1, borderRadius: 11, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  fontBtnText: { fontSize: 18, fontWeight: '500', includeFontPadding: false, textAlignVertical: 'center' },
  themeRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  themeSwatch: {
    flex: 1,
    height: 52,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
