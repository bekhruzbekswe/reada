import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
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

import { IconCheck, IconUpload } from '@/components/icons';
import { BigTitle } from '@/components/ui';
import { titleFromFilename } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Radii, Screen } from '@/theme/tokens';

type Stage = 'idle' | 'importing';
type Toast = { title: string; bookId: string };

export default function AddBookScreen() {
  const { importBook } = useLibrary();
  const router = useRouter();

  const [stage, setStage] = useState<Stage>('idle');
  const [pct, setPct] = useState(0);
  const [name, setName] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);

  const toastY = useRef(new Animated.Value(-120)).current;
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (tickRef.current) clearInterval(tickRef.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const showToast = useCallback(
    (next: Toast) => {
      setToast(next);
      Animated.spring(toastY, { toValue: 0, useNativeDriver: true, friction: 9 }).start();
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => {
        Animated.timing(toastY, { toValue: -120, duration: 220, useNativeDriver: true }).start(() =>
          setToast(null)
        );
      }, 4000);
    },
    [toastY]
  );

  const pickFile = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/epub+zip',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return;

    const asset = res.assets[0];
    const title = titleFromFilename(asset.name ?? 'Imported Book');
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

    let book;
    try {
      book = await importPromise;
    } catch {
      if (tickRef.current) clearInterval(tickRef.current);
      setStage('idle');
      return;
    }

    if (tickRef.current) clearInterval(tickRef.current);
    setPct(100);
    setTimeout(() => {
      setStage('idle');
      setPct(0);
      showToast({ title: book!.title, bookId: book!.id });
    }, 260);
  }, [importBook, showToast]);

  const openAdded = useCallback(() => {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    const bookId = toast.bookId;
    setToast(null);
    router.push({ pathname: '/reader/[id]', params: { id: bookId } });
  }, [toast, router]);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.content}>
        <BigTitle style={{ marginTop: 8 }}>Add Book</BigTitle>

        <View style={styles.hero}>
          <Text style={styles.encourage}>
            Bring the books you love into one calm, beautiful place.
          </Text>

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
        </View>
      </View>

      {/* Notification banner */}
      {toast ? (
        <Animated.View style={[styles.toast, { transform: [{ translateY: toastY }] }]}>
          <View style={styles.toastCheck}>
            <IconCheck size={16} color="#fff" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.toastTitle}>Added to your Library</Text>
            <Text numberOfLines={1} style={styles.toastBook}>
              {toast.title}
            </Text>
          </View>
          <Pressable onPress={openAdded} style={styles.toastChip}>
            <Text style={styles.toastChipText}>Read</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { flex: 1, paddingHorizontal: Screen.padX, paddingTop: 6 },
  hero: { flex: 1, justifyContent: 'center', paddingBottom: 60 },
  encourage: {
    fontFamily: Fonts.serif,
    fontSize: 19,
    lineHeight: 28,
    color: Colors.inkSoft,
    marginBottom: 22,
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
  toast: {
    position: 'absolute',
    top: 56,
    left: Screen.padX,
    right: Screen.padX,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: Radii.md,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
  toastCheck: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTitle: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  toastBook: { fontSize: 13, color: Colors.gray, marginTop: 1 },
  toastChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  toastChipText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
