import { StyleSheet, Text, TextStyle } from 'react-native';

import { Colors, FontSize } from '@/theme/tokens';

/** The big bold screen title used on every top-level screen. */
export function BigTitle({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  title: {
    fontSize: FontSize.screenTitle,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: Colors.ink,
  },
});
