import { BlurView } from 'expo-blur';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconLibrary, IconPlus, IconReadingNow, IconSearch } from '@/components/icons';
import { Colors } from '@/theme/tokens';

/** Minimal shape of what expo-router's <Tabs tabBar> hands us (avoids a fragile deep import). */
type TabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: any;
};

const TABS: Record<
  string,
  { label: string; Icon: (p: { size?: number; color?: string }) => React.ReactNode }
> = {
  index: { label: 'Reading Now', Icon: IconReadingNow },
  library: { label: 'Library', Icon: IconLibrary },
  search: { label: 'Search', Icon: IconSearch },
  add: { label: 'Add Book', Icon: IconPlus },
};

export function TabBar({ state, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom || 10 }]}>
      <BlurView intensity={24} tint="light" style={StyleSheet.absoluteFill} />
      <View style={styles.overlay} />
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null; // skip hidden routes (e.g. profile)
          const focused = state.index === index;
          const color = focused ? Colors.accent : Colors.tabInactive;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          return (
            <Pressable key={route.key} onPress={onPress} style={styles.item} hitSlop={6}>
              {tab.Icon({ size: 25, color })}
              <Text style={[styles.label, { color }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.page,
    paddingTop: 10,
    paddingHorizontal: 14,
  },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.86)' },
  row: { flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontSize: 10, fontWeight: '500' },
});
