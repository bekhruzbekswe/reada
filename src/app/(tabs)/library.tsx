import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { IconCheck, IconTrash, IconX } from '@/components/icons';
import { BigTitle, ConfirmDialog } from '@/components/ui';
import { Book } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Radii, Screen } from '@/theme/tokens';

const FILTERS = ['All', 'Books', 'Audiobooks'] as const;
const GAP = 18;

export default function LibraryScreen() {
  const { books, removeBooks } = useLibrary();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  // null = normal mode; a Set (possibly empty) = selection mode.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [confirming, setConfirming] = useState(false);

  const colWidth = Math.floor((width - Screen.padX * 2 - GAP) / 2);

  // Audiobooks is inert in v1 (no audiobooks exist) → shows an empty filtered set.
  const shown = filter === 'Audiobooks' ? [] : books;

  const selecting = selected !== null;
  const selectedCount = selected?.size ?? 0;

  const open = (b: Book) =>
    router.push({ pathname: '/reader/[id]', params: { id: b.id } });

  const startSelecting = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelected(new Set([id]));
  }, []);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelecting = useCallback(() => setSelected(null), []);

  const onPressBook = (b: Book) => {
    if (selecting) toggle(b.id);
    else open(b);
  };

  const confirmDelete = useCallback(async () => {
    const ids = selected ? [...selected] : [];
    setConfirming(false);
    await removeBooks(ids);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSelected(null);
  }, [selected, removeBooks]);

  // Count-aware confirmation copy.
  const firstSelected = selected ? books.find((b) => selected.has(b.id)) : undefined;
  const dialogTitle =
    selectedCount === 1
      ? `Delete “${firstSelected?.title ?? 'this book'}”?`
      : `Delete ${selectedCount} books?`;
  const dialogMessage =
    selectedCount === 1
      ? 'This book and your place in it will be gone for good.'
      : `These ${selectedCount} books and all your reading progress will be gone for good.`;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <BigTitle style={{ marginTop: 8 }}>{selecting ? `${selectedCount} Selected` : 'Library'}</BigTitle>
        </View>

        <View style={styles.filtersRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filters}
            contentContainerStyle={styles.filtersContent}>
            {FILTERS.map((f) => {
              const active = f === filter;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  hitSlop={{ top: 6, bottom: 6 }}
                  style={[styles.chip, { backgroundColor: active ? Colors.accent : Colors.field }]}>
                  <Text style={[styles.chipText, { color: active ? '#fff' : Colors.chipFg }]}>{f}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selecting ? (
            <>
              <Pressable onPress={exitSelecting} hitSlop={10} style={styles.cancelBtn}>
                <IconX size={22} color={Colors.chipFg} strokeWidth={2.4} />
              </Pressable>
              <Pressable
                onPress={() => selectedCount > 0 && setConfirming(true)}
                disabled={selectedCount === 0}
                hitSlop={10}
                style={[styles.trash, selectedCount === 0 && styles.trashDisabled]}>
                <IconTrash
                  size={24}
                  color={selectedCount === 0 ? Colors.grayFaint : Colors.signoutText}
                />
              </Pressable>
            </>
          ) : null}
        </View>

        {shown.length === 0 ? (
          <Text style={styles.empty}>
            {filter === 'Audiobooks' ? 'No audiobooks yet.' : 'Your library is empty.'}
          </Text>
        ) : (
          <View style={styles.grid}>
            {shown.map((b) => {
              const isSelected = selected?.has(b.id) ?? false;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => onPressBook(b)}
                  onLongPress={() => startSelecting(b.id)}
                  delayLongPress={300}
                  style={{ width: colWidth, marginBottom: 24 }}>
                  <View style={[selecting && !isSelected && styles.coverDim]}>
                    <BookCover book={b} width={colWidth} showProgress />
                  </View>
                  {selecting ? (
                    <View style={[styles.badge, isSelected ? styles.badgeOn : styles.badgeOff]}>
                      {isSelected ? <IconCheck size={15} color="#fff" strokeWidth={3} /> : null}
                    </View>
                  ) : null}
                  <Text numberOfLines={1} style={styles.bookTitle}>
                    {b.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.bookAuthor}>
                    {b.author}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        title={dialogTitle}
        message={dialogMessage}
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Screen.padX, paddingTop: 6, paddingBottom: 30 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Fixed height so adding the ✕/trash buttons in selection mode doesn't grow the row
  // (and shift the grid) — the chips alone are shorter than the buttons.
  filtersRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42, marginTop: 18, marginBottom: 4 },
  cancelBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.field,
  },
  filters: { flex: 1, marginHorizontal: -Screen.padX },
  filtersContent: { paddingHorizontal: Screen.padX, gap: 9 },
  chip: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: Radii.pill },
  chipText: { fontSize: 15.5, fontWeight: '500' },
  trash: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fcecea',
  },
  trashDisabled: { backgroundColor: Colors.field },
  grid: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  coverDim: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOn: { backgroundColor: Colors.accent, borderWidth: 2, borderColor: '#fff' },
  badgeOff: { backgroundColor: 'rgba(0,0,0,0.18)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  bookTitle: {
    fontSize: 14.5,
    fontWeight: '500',
    color: Colors.ink,
    marginTop: 10,
    lineHeight: 18,
  },
  bookAuthor: { fontSize: 12.5, color: Colors.grayLight, marginTop: 2 },
  empty: { marginTop: 60, textAlign: 'center', color: Colors.grayFaint, fontSize: 15 },
});
