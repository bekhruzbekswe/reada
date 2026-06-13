import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { BigTitle } from '@/components/ui';
import { Book } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Fonts, Radii, Screen } from '@/theme/tokens';

export default function ReadingNowScreen() {
  const { books, currentBook } = useLibrary();
  const router = useRouter();

  const open = (b: Book) => router.push({ pathname: '/reader/[id]', params: { id: b.id } });
  const upNext = books.filter((b) => b.id !== currentBook?.id).slice(0, 5);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <BigTitle>Reading Now</BigTitle>
          <Pressable onPress={() => router.push('/profile')} style={styles.avatar}>
            <Image
              source={require('../../../assets/images/profile.png')}
              style={styles.avatarImg}
              contentFit="cover"
            />
          </Pressable>
        </View>

        {currentBook ? (
          <Pressable onPress={() => open(currentBook)} style={styles.continueCard}>
            <BookCover book={currentBook} width={96} height={144} radius={8} />
            <View style={styles.continueInfo}>
              <Text numberOfLines={2} style={styles.continueTitle}>
                {currentBook.title}
              </Text>
              <Text style={styles.continueAuthor}>{currentBook.author}</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.min(100, currentBook.progress)}%` }]} />
              </View>
              <Text style={styles.progressLabel}>
                {currentBook.progress > 0 ? `${Math.round(currentBook.progress)}% complete` : 'Start reading'}
              </Text>
            </View>
          </Pressable>
        ) : null}

        {upNext.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Up Next</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.shelf}
              contentContainerStyle={styles.shelfContent}>
              {upNext.map((b) => (
                <Pressable key={b.id} onPress={() => open(b)} style={{ width: 116 }}>
                  <BookCover book={b} width={116} height={174} radius={9} titleSize={18} />
                  <Text numberOfLines={2} style={styles.shelfTitle}>
                    {b.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.shelfAuthor}>
                    {b.author}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <LinearGradient colors={[Colors.accent, Colors.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.quote}>
          <Text style={styles.quoteEyebrow}>FROM YOUR LIBRARY</Text>
          <Text style={styles.quoteText}>
            “It is a truth universally acknowledged, that a single man in possession of a good fortune,
            must be in want of a wife.”
          </Text>
          <Text style={styles.quoteAttr}>Pride and Prejudice · Jane Austen</Text>
        </LinearGradient>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.white },
  content: { paddingHorizontal: Screen.padX, paddingTop: 6, paddingBottom: 30 },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 8 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },

  continueCard: {
    marginTop: 22,
    backgroundColor: Colors.card,
    borderRadius: Radii.xl,
    padding: 20,
    flexDirection: 'row',
    gap: 18,
  },
  continueInfo: { flex: 1, justifyContent: 'center' },
  continueTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 22, lineHeight: 24, color: Colors.ink },
  continueAuthor: { fontSize: 14, color: Colors.gray, marginTop: 4 },
  progressTrack: { marginTop: 16, height: 4, borderRadius: 3, backgroundColor: Colors.hair, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: Colors.accent },
  progressLabel: { fontSize: 12, color: Colors.grayLight, marginTop: 7 },

  sectionTitle: { marginTop: 30, fontSize: 21, fontWeight: '700', letterSpacing: -0.3, color: Colors.ink },
  shelf: { marginHorizontal: -Screen.padX, marginTop: 16 },
  shelfContent: { paddingHorizontal: Screen.padX, gap: 16 },
  shelfTitle: { fontSize: 13, fontWeight: '500', color: Colors.ink, marginTop: 9, lineHeight: 16 },
  shelfAuthor: { fontSize: 12, color: Colors.grayLight },

  quote: { marginTop: 30, borderRadius: Radii.xl, padding: 24 },
  quoteEyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, color: '#eafff5', opacity: 0.8 },
  quoteText: { fontFamily: Fonts.serifItalic, fontSize: 21, lineHeight: 28, color: '#eafff5', marginTop: 12 },
  quoteAttr: { fontSize: 13, color: '#eafff5', opacity: 0.85, marginTop: 14 },
});
