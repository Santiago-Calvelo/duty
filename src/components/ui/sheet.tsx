import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, createStyles, maxContentWidth, radius, spacing } from '@/theme';

/** Panel que sube desde abajo, sobre la pantalla. Se cierra al tocar afuera o con el botón atrás. */
export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.outside} />
        <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheet} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 9, 14, 0.7)' },
  outside: { flex: 1, minHeight: spacing.xxl },
  sheet: {
    flexGrow: 0,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  content: { gap: spacing.sm, padding: spacing.md },
}));
