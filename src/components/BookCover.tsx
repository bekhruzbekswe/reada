import { Image } from 'expo-image';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Book, coverFor } from '@/lib/books';
import { Colors, Fonts } from '@/theme/tokens';

type Props = {
  book: Book;
  width: number;
  height?: number;
  radius?: number;
  titleSize?: number;
  showProgress?: boolean;
  style?: ViewStyle;
};

/**
 * Book cover. Shows the real EPUB cover image once one has been extracted; otherwise
 * falls back to a typographic placeholder — solid deterministic color + serif title,
 * matching the mockup. Both keep the same size, rounding, shadow, and progress overlay.
 */
export function BookCover({
  book,
  width,
  height,
  radius = 10,
  titleSize,
  showProgress = false,
  style,
}: Props) {
  const palette = coverFor(book.id);
  const h = height ?? Math.round(width * 1.5);
  const pad = Math.max(10, Math.round(width * 0.14));
  const tSize = titleSize ?? Math.max(10, Math.round(width * 0.16));

  const progressBar =
    showProgress && book.progress > 0 ? (
      <View style={[styles.progress, { width: `${Math.min(100, book.progress)}%` }]} />
    ) : null;

  if (book.coverUri) {
    return (
      <View
        style={[
          styles.cover,
          { width, height: h, borderRadius: radius, backgroundColor: palette.bg },
          style,
        ]}>
        <Image
          source={{ uri: book.coverUri }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          contentFit="cover"
          transition={150}
        />
        {progressBar}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.cover,
        { width, height: h, borderRadius: radius, backgroundColor: palette.bg, padding: pad },
        style,
      ]}>
      <Text
        numberOfLines={4}
        style={{ fontFamily: Fonts.serifSemiBold, fontSize: tSize, lineHeight: tSize * 1.12, color: palette.text }}>
        {book.title}
      </Text>
      <Text
        numberOfLines={1}
        style={{
          fontSize: Math.max(7.5, tSize * 0.5),
          letterSpacing: 0.4,
          textTransform: 'uppercase',
          color: palette.text,
          opacity: 0.72,
        }}>
        {book.author}
      </Text>

      {progressBar}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    // soft drop shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
  progress: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 3,
    backgroundColor: Colors.accentBright,
  },
});
