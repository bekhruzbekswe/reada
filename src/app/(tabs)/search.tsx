import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { IconChevronRight, IconSearch } from '@/components/icons';
import { BigTitle } from '@/components/ui';
import { Book } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Radii, Screen } from '@/theme/tokens';

const GENRES = [
  { name: 'Classics', color: '#3a4452' },
  { name: 'Romance', color: '#9c6f72' },
  { name: 'Mystery', color: '#2f4a3a' },
  { name: 'Horror', color: '#5a1f1c' },
  { name: 'Poetry', color: '#43314f' },
  { name: 'Adventure', color: '#7a3a1d' },
];

export default function SearchScreen() {
  const { books } = useLibrary();
  const router = useRouter();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () => (q ? books.filter((b) => `${b.title} ${b.author} ${b.genre}`.toLowerCase().includes(q)) : []),
    [q, books]
  );

  const open = (b: Book) => router.push({ pathname: '/reader/[id]', params: { id: b.id } });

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
            placeholder="Title, author, or genre"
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
            <Text style={styles.resultCount}>
              {results.length} result{results.length === 1 ? '' : 's'}
            </Text>
            {results.map((b) => (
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
                <IconChevronRight />
              </Pressable>
            ))}
            {results.length === 0 ? <Text style={styles.noResults}>No books found</Text> : null}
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

  resultCount: { fontSize: 13, color: Colors.grayLight, marginBottom: 6 },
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
  noResults: { textAlign: 'center', color: Colors.grayFaint, fontSize: 15, paddingVertical: 50 },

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
});
