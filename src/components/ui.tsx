import { Modal, Pressable, StyleSheet, Text, TextStyle, View } from 'react-native';

import { Colors, FontSize, Fonts, Radii } from '@/theme/tokens';

/** The big bold screen title used on every top-level screen. */
export function BigTitle({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Renders the confirm button in the destructive (red) style. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * App-styled confirmation dialog — a centered card over a dimmed backdrop, Newsreader
 * serif heading and warm body, with a neutral cancel and a (optionally destructive)
 * confirm. Used in place of the stock system alert so confirmations feel like Reada.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        {/* Stop taps inside the card from dismissing via the backdrop. */}
        <Pressable style={styles.dialog} onPress={() => {}}>
          <Text style={styles.dialogTitle}>{title}</Text>
          <Text style={styles.dialogMessage}>{message}</Text>
          <View style={styles.dialogActions}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.btn, styles.btnCancel, pressed && styles.btnPressed]}>
              <Text style={styles.btnCancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.btn,
                destructive ? styles.btnDestructive : styles.btnConfirm,
                pressed && styles.btnPressed,
              ]}>
              <Text style={styles.btnConfirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: FontSize.screenTitle,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,20,22,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.white,
    borderRadius: Radii.xl,
    paddingTop: 26,
    paddingBottom: 18,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22,
    shadowRadius: 32,
    elevation: 12,
  },
  dialogTitle: {
    fontFamily: Fonts.serifSemiBold,
    fontSize: 23,
    lineHeight: 28,
    color: Colors.ink,
    textAlign: 'center',
  },
  dialogMessage: {
    fontSize: 14.5,
    lineHeight: 21,
    color: Colors.gray,
    textAlign: 'center',
    marginTop: 10,
  },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  btn: {
    flex: 1,
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: { opacity: 0.7 },
  btnCancel: { backgroundColor: Colors.field },
  btnCancelText: { fontSize: 15.5, fontWeight: '600', color: Colors.ink },
  btnConfirm: { backgroundColor: Colors.accent },
  btnDestructive: { backgroundColor: Colors.signoutText },
  btnConfirmText: { fontSize: 15.5, fontWeight: '600', color: '#fff' },
});
