import { useState } from 'react';
import { TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { borderWidth, createStyles, maxFontScale, minTouchTarget, radius, spacing, textStyles, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  /** Nombre del campo: visible, salvo con `hideLabel` (p. ej. dentro de una tabla con encabezados). */
  label: string;
  hideLabel?: boolean;
  invalid?: boolean;
  /** Celda de una tabla: centrada y sin margen interior. */
  compact?: boolean;
  /** El usuario lo cambió: se marca como en `ValueCell`. */
  edited?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Campo de texto. Estados: default, focused (anillo), error (borde y `aria-invalid`), disabled. */
export function TextField({ label, hideLabel = false, invalid = false, compact = false, edited = false, editable = true, style, onBlur, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.field, style]}>
      {hideLabel ? null : (
        <AppText variant="secondary" color="textMuted">
          {label}
        </AppText>
      )}
      <TextInput
        {...rest}
        editable={editable}
        accessibilityLabel={edited ? `${label}, edited` : label}
        aria-invalid={invalid}
        maxFontSizeMultiplier={maxFontScale.default}
        placeholderTextColor={colors.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, compact && styles.compact, edited && styles.edited, focused && styles.focused, invalid && styles.invalid, !editable && styles.disabled]}
      />
    </View>
  );
}

const useStyles = createStyles((t) => ({
  field: { gap: spacing.xxs },
  input: {
    ...textStyles.bodyStrong,
    // Sin alto de línea: en iOS descoloca el texto dentro del campo.
    lineHeight: undefined,
    minHeight: minTouchTarget,
    width: '100%',
    paddingHorizontal: spacing.sm,
    color: t.colors.textPrimary,
    backgroundColor: t.colors.controlFill,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    borderColor: t.colors.border,
  },
  compact: { minHeight: 44, paddingHorizontal: 0, textAlign: 'center', borderRadius: radius.sm },
  edited: { color: t.colors.warning, borderColor: t.colors.warning },
  // `outline` a cero: en web el navegador dibuja el suyo encima del borde.
  focused: { borderColor: t.colors.focusRing, outlineStyle: 'solid', outlineWidth: 0 },
  invalid: { borderColor: t.colors.error },
  disabled: { opacity: 0.45 },
}));
