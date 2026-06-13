import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconCheck, IconUpload, IconX } from '@/components/icons';
import { BigTitle } from '@/components/ui';
import { titleFromFilename } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Radii, Screen } from '@/theme/tokens';

type Stage = 'idle' | 'importing';
type Result =
  | { type: 'success'; title: string }
  | { type: 'error'; title: string; message: string }
  | null;

export default function AddBookScreen() {
  const { importBook } = useLibrary();

  const [stage, setStage] = useState<Stage>('idle');
  const [pct, setPct] = useState(0);
  const [name, setName] = useState('');
  const [result, setResult] = useState<Result>(null);

  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Entrance for the result card. Driven from an effect (after the card is mounted) so the
  // native animation attaches cleanly — the old absolute toast started its slide-in before
  // mounting and got stuck off-screen, which is why it never appeared.
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!result) return;
    appear.setValue(0);
    Animated.spring(appear, { toValue: 1, useNativeDriver: true, friction: 8, tension: 80 }).start();
  }, [result, appear]);

  useEffect(
    () => () => {
      if (tickRef.current) clearInterval(tickRef.current);
    },
    []
  );

  const pickFile = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/epub+zip',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return;

    const asset = res.assets[0];
    const title = titleFromFilename(asset.name ?? 'Imported Book');
    setResult(null);
    setName(title);
    setStage('importing');
    setPct(0);

    // Kick off the real copy + a brief progress animation; finish when both are done.
    const importPromise = importBook(asset.uri, { title, author: 'Imported' });

    let progress = 0;
    tickRef.current = setInterval(() => {
      progress = Math.min(92, progress + 8 + Math.random() * 10);
      setPct(progress);
    }, 110);

    try {
      const book = await importPromise;
      if (tickRef.current) clearInterval(tickRef.current);
      setPct(100);
      setTimeout(() => {
        setStage('idle');
        setPct(0);
        setResult({ type: 'success', title: book.title });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 240);
    } catch {
      if (tickRef.current) clearInterval(tickRef.current);
      setStage('idle');
      setPct(0);
      setResult({
        type: 'error',
        title,
        message: 'We couldn’t import this file. Make sure it’s a valid EPUB.',
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [importBook]);

  const dismiss = useCallback(() => setResult(null), []);

  const cardAnim = {
    opacity: appear.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.content}>
        <BigTitle style={{ marginTop: 8 }}>Add Book</BigTitle>

        <View style={styles.hero}>
          <View style={styles.anchor}>
            {/* Floating result — absolutely positioned above the drag area, so showing or
                hiding it never moves the drop zone or the text below it. */}
            {stage === 'idle' && result ? (
              <Animated.View style={[styles.notif, cardAnim]} pointerEvents="box-none">
                <View
                  style={[
                    styles.card,
                    result.type === 'success' ? styles.cardSuccess : styles.cardError,
                  ]}>
                  <View
                    style={[
                      styles.cardBadge,
                      { backgroundColor: result.type === 'success' ? Colors.accent : Colors.signoutText },
                    ]}>
                    {result.type === 'success' ? (
                      <IconCheck size={16} color="#fff" />
                    ) : (
                      <IconX size={15} color="#fff" />
                    )}
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cardTitle}>
                      {result.type === 'success' ? 'Added to your Library' : 'Couldn’t add that book'}
                    </Text>
                    <Text numberOfLines={2} style={styles.cardSub}>
                      {result.type === 'success' ? result.title : result.message}
                    </Text>
                  </View>

                  {result.type === 'error' ? (
                    <Pressable onPress={pickFile} style={[styles.cardCta, styles.cardCtaError]}>
                      <Text style={styles.cardCtaText}>Retry</Text>
                    </Pressable>
                  ) : null}

                  <Pressable onPress={dismiss} hitSlop={10} style={styles.cardClose}>
                    <IconX size={14} color={Colors.grayLight} strokeWidth={2.2} />
                  </Pressable>
                </View>
              </Animated.View>
            ) : null}

            {stage === 'idle' ? (
              <Pressable onPress={pickFile} style={styles.dropZone}>
                <View style={styles.iconCircle}>
                  <IconUpload size={28} color={Colors.accent} />
                </View>
                <Text style={styles.dropTitle}>Choose a file to import</Text>
                <Text style={styles.dropHint}>Drag a file here, or tap to browse</Text>
              </Pressable>
            ) : (
              <View style={styles.importingBox}>
                <View style={styles.miniCover}>
                  <ActivityIndicator color="#eafff5" />
                </View>
                <Text numberOfLines={1} style={styles.importingTitle}>
                  Importing “{name}”
                </Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>
                <Text style={styles.importingHint}>{Math.round(pct)}% · preparing your book</Text>
              </View>
            )}

            <Text style={styles.encourage}>
              Bring the books you love into one calm, beautiful place.
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { flex: 1, paddingHorizontal: Screen.padX, paddingTop: 6 },
  hero: { flex: 1, justifyContent: 'center' },
  // Wraps the drag area + text so the floating notification can anchor above it.
  anchor: { position: 'relative' },
  // Floating notification slot: pinned just above the drag area, out of the layout flow.
  notif: { position: 'absolute', left: 0, right: 0, bottom: '100%', paddingBottom: 14 },
  encourage: {
    fontFamily: Fonts.serif,
    fontSize: 19,
    lineHeight: 28,
    color: Colors.inkSoft,
    marginTop: 18,
    paddingHorizontal: 6,
  },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.dashed,
    borderRadius: Radii.xl,
    paddingVertical: 66,
    paddingHorizontal: 24,
    alignItems: 'center',
    backgroundColor: Colors.dropBg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropTitle: { fontSize: 17, fontWeight: '600', color: Colors.ink, marginTop: 18 },
  dropHint: { fontSize: 13, color: Colors.grayLight, marginTop: 4 },
  importingBox: {
    borderWidth: 2,
    borderColor: Colors.uploadBorder,
    borderRadius: Radii.xl,
    height: 257,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: Colors.dropBg,
  },
  miniCover: {
    width: 78,
    height: 114,
    borderRadius: 8,
    backgroundColor: Colors.accentDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importingTitle: { fontSize: 16, fontWeight: '600', color: Colors.ink, marginTop: 16 },
  progressTrack: {
    width: '100%',
    marginTop: 12,
    height: 6,
    borderRadius: 4,
    backgroundColor: Colors.hair,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: Colors.accent },
  importingHint: { fontSize: 13, color: Colors.grayLight, marginTop: 9 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: Radii.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  cardSuccess: { backgroundColor: '#f1faf5', borderColor: '#d6efe1' },
  cardError: { backgroundColor: '#fdf0ee', borderColor: '#f6d7d2' },
  cardBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  cardSub: { fontSize: 13, color: Colors.gray, marginTop: 1 },
  cardCta: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  cardCtaError: { backgroundColor: Colors.signoutText },
  cardCtaText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  cardClose: { padding: 2 },
});
