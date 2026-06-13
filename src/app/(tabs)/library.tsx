import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { BigTitle } from '@/components/ui';
import { Book } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Radii, Screen } from '@/theme/tokens';

const FILTERS = ['All', 'Books', 'Audiobooks'] as const;
const GAP = 18;

export default function LibraryScreen() {
  const { books } = useLibrary();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');

  const colWidth = Math.floor((width - Screen.padX * 2 - GAP) / 2);

  // Audiobooks is inert in v1 (no audiobooks exist) → shows an empty filtered set.
  const shown = filter === 'Audiobooks' ? [] : books;

  const open = (b: Book) =>
    router.push({ pathname: '/reader/[id]', params: { id: b.id } });

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <BigTitle style={{ marginTop: 8 }}>Library</BigTitle>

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
                style={[styles.chip, { backgroundColor: active ? Colors.accent : Colors.field }]}>
                <Text style={[styles.chipText, { color: active ? '#fff' : Colors.chipFg }]}>{f}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {shown.length === 0 ? (
          <Text style={styles.empty}>
            {filter === 'Audiobooks' ? 'No audiobooks yet.' : 'Your library is empty.'}
          </Text>
        ) : (
          <View style={styles.grid}>
            {shown.map((b) => (
              <Pressable key={b.id} onPress={() => open(b)} style={{ width: colWidth, marginBottom: 24 }}>
                <BookCover book={b} width={colWidth} showProgress />
                <Text numberOfLines={2} style={styles.bookTitle}>
                  {b.title}
                </Text>
                <Text numberOfLines={1} style={styles.bookAuthor}>
                  {b.author}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Screen.padX, paddingTop: 6, paddingBottom: 30 },
  filters: { marginHorizontal: -Screen.padX, marginTop: 18, marginBottom: 4 },
  filtersContent: { paddingHorizontal: Screen.padX, gap: 9 },
  chip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: Radii.pill },
  chipText: { fontSize: 13.5, fontWeight: '500' },
  grid: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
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
