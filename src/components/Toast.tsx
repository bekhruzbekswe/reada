import { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { IconCheck, IconX } from '@/components/icons';
import { Colors, Radii } from '@/theme/tokens';

export type ToastVariant = 'success' | 'error';

type ToastProps = {
  variant: ToastVariant;
  title: string;
  message: string;
  /** Called on timeout or when the ✕ is tapped. */
  onDismiss: () => void;
  /** Optional inline action (e.g. Retry on error). */
  action?: { label: string; onPress: () => void };
  /** Auto-dismiss delay in ms; defaults to ~2.5s. */
  autoHideMs?: number;
  /** Positioning supplied by the parent (the toast is absolutely placed by the screen). */
  style?: StyleProp<ViewStyle>;
};

const DEFAULT_AUTO_HIDE = 2500;

/**
 * A floating success/error notification. Owns its spring entrance and a single auto-dismiss
 * timer, so every screen that uses it behaves identically (Add import + Search download).
 * The parent decides where it sits via `style`.
 */
export function Toast({
  variant,
  title,
  message,
  onDismiss,
  action,
  autoHideMs = DEFAULT_AUTO_HIDE,
  style,
}: ToastProps) {
  const appear = useRef(new Animated.Value(0)).current;
  // Read onDismiss through a ref so a caller passing a fresh closure each render doesn't
  // re-arm the entrance/timer — otherwise the parent re-rendering (e.g. download progress)
  // makes the same toast animate in again and look like a second toast.
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    appear.setValue(0);
    Animated.spring(appear, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
      tension: 80,
    }).start();
    const timer = setTimeout(() => onDismissRef.current(), autoHideMs);
    return () => clearTimeout(timer);
    // Arm once per toast — only when its content changes, not on every parent render.
  }, [appear, autoHideMs, variant, title, message]);

  const anim = {
    opacity: appear.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  };

  const success = variant === 'success';

  return (
    <Animated.View style={[anim, style]} pointerEvents="box-none">
      <View style={[styles.card, success ? styles.cardSuccess : styles.cardError]}>
        <View
          style={[
            styles.badge,
            { backgroundColor: success ? Colors.accent : Colors.signoutText },
          ]}>
          {success ? <IconCheck size={16} color="#fff" /> : <IconX size={15} color="#fff" />}
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{title}</Text>
          <Text numberOfLines={2} style={styles.sub}>
            {message}
          </Text>
        </View>

        {action ? (
          <Pressable
            onPress={action.onPress}
            style={[styles.cta, !success && styles.ctaError]}>
            <Text style={styles.ctaText}>{action.label}</Text>
          </Pressable>
        ) : null}

        <Pressable onPress={onDismiss} hitSlop={10} style={styles.close}>
          <IconX size={14} color={Colors.grayLight} strokeWidth={2.2} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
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
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  sub: { fontSize: 13, color: Colors.gray, marginTop: 1 },
  cta: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  ctaError: { backgroundColor: Colors.signoutText },
  ctaText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  close: { padding: 2 },
});
