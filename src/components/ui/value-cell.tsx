import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { borderWidth, createStyles, minTouchTarget, radius } from '@/theme';

import { AppText } from './app-text';

export interface ValueCellProps {
  value: string;
  /** Qué es el valor, con su fila y columna: `Load week, sets`. */
  accessibilityLabel: string;
  /** El usuario lo cambió a mano. */
  edited?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Valor de una tabla que se toca para cambiarlo. */
export function ValueCell({ value, accessibilityLabel, edited = false, onPress, style }: ValueCellProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}: ${value}${edited ? ', edited' : ''}`}
      accessibilityHint="Changes this value"
      onPress={onPress}
      style={({ pressed }) => [styles.cell, edited && styles.edited, pressed && styles.pressed, style]}
    >
      <AppText variant="data" color={edited ? 'warning' : 'textPrimary'} maxFontSizeMultiplier={1.2} style={styles.text}>
        {value}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  cell: { flex: 1, minHeight: minTouchTarget, borderRadius: radius.sm, borderWidth: borderWidth.hairline, ...t.edge('control'), backgroundColor: t.colors.controlFill, alignItems: 'center', justifyContent: 'center' },
  edited: { borderColor: t.colors.warning, borderTopColor: t.colors.warning, borderBottomColor: t.colors.warning },
  pressed: { opacity: 0.8 },
  text: { textAlign: 'center' },
}));
