import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { IconChevronRight, IconDownload } from '@/components/icons';
import { Colors } from '@/theme/tokens';

/**
 * A fixed 40×40 control for a network search row, so the three states never change size or
 * position (no layout shift in the list):
 *  - idle        → tappable circle with a download arrow
 *  - downloading → progress ring with the percentage in the middle
 *  - done        → a plain chevron (no background); the book is in the library
 *
 * Entering `done` cross-fades the full 100% ring out and the chevron in (opacity only — no
 * motion, so it's gentle and vestibular-safe).
 */
export type DownloadState = 'idle' | 'downloading' | 'done';

const SIZE = 40;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const FADE_MS = 320;

type Props = {
  state: DownloadState;
  /** 0–100, used in the `downloading` state. */
  progress?: number;
  onPress?: () => void;
};

/** The progress ring graphic + centered percentage (no wrapper box). */
function ringContent(progress: number) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={Colors.accentTint} strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={Colors.accent}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - pct / 100)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <Text style={styles.pct}>{pct}</Text>
    </>
  );
}

export function DownloadButton({ state, progress = 0, onPress }: Props) {
  const fade = useRef(new Animated.Value(state === 'done' ? 1 : 0)).current;
  // Remember the last download % so the ring can fade out from where it finished (100).
  const lastProgress = useRef(progress);
  if (state === 'downloading') lastProgress.current = progress;

  useEffect(() => {
    if (state === 'done') {
      Animated.timing(fade, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();
    } else {
      fade.stopAnimation();
      fade.setValue(0);
    }
  }, [state, fade]);

  if (state === 'idle') {
    return (
      <Pressable onPress={onPress} hitSlop={6} style={[styles.circle, styles.idleCircle]}>
        <IconDownload size={20} color={Colors.accent} />
      </Pressable>
    );
  }

  if (state === 'downloading') {
    return <View style={styles.circle}>{ringContent(progress)}</View>;
  }

  // done — cross-fade the full ring out and the chevron in.
  return (
    <View style={styles.circle}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          { opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
        ]}>
        {ringContent(lastProgress.current)}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: fade }]}>
        <IconChevronRight size={20} color={Colors.grayFaint} strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  idleCircle: { backgroundColor: Colors.accentTint },
  pct: { fontSize: 11, fontWeight: '700', color: Colors.accent },
});
