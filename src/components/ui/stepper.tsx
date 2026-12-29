import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { typedNumber } from '@/domain/program';
import { borderWidth, maxFontScale, minTouchTarget, radius, spacing, textStyles, useTheme } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

export interface StepperProps {
  /** Nombre visible del dato. */
  label: string;
  hint?: string;
  value: string;
  /** Sin función, ese lado está en su límite. */
  onDecrease?: () => void;
  onIncrease?: () => void;
  /** El nombre arriba y los botones abajo, a todo el ancho. */
  stacked?: boolean;
  /** Con esto, tocar el valor lo abre para escribirlo con el teclado. */
  type?: { value: number; min: number; max: number; decimal?: boolean; onType: (value: number) => void };
}

/** Mantener apretado repite el cambio hasta soltar o llegar al límite. */
function useRepeat(action: (() => void) | undefined) {
  const latest = useRef(action);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => {
    latest.current = action;
    if (!action) stop();
  }, [action]);
  useEffect(() => stop, []);
  return {
    disabled: !action,
    onPress: action,
    onLongPress: () => {
      stop();
      timer.current = setInterval(() => latest.current?.(), 90);
    },
    onPressOut: stop,
  };
}

/** Un dato que se ajusta con dos botones o, si tiene `type`, también con el teclado. */
export function Stepper({ label, hint, value, onDecrease, onIncrease, stacked = false, type }: StepperProps) {
  const { colors } = useTheme();
  // Texto a medio escribir. Lo válido se aplica al momento: tocar "Save" sin cerrar el teclado no lo pierde.
  const [draft, setDraft] = useState<string | null>(null);
  const less = useRepeat(onDecrease);
  const more = useRepeat(onIncrease);
  return (
    <View style={[styles.row, stacked && styles.stacked]}>
      <View style={[styles.texts, stacked && styles.full]}>
        <AppText variant="bodyStrong">{label}</AppText>
        {hint ? (
          <AppText variant="secondary" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <IconButton icon="minus" accessibilityLabel={`Less, ${label}`} {...less} />
      {type && draft != null ? (
        <TextInput
          autoFocus
          selectTextOnFocus
          value={draft}
          onChangeText={(text) => {
            setDraft(text);
            const n = typedNumber(text, type);
            if (n != null) type.onType(n);
          }}
          onBlur={() => setDraft(null)}
          onSubmitEditing={() => setDraft(null)}
          keyboardType={type.decimal ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
          accessibilityLabel={label}
          aria-invalid={typedNumber(draft, type) == null}
          maxFontSizeMultiplier={maxFontScale.default}
          style={[styles.value, styles.input, { color: colors.textPrimary, backgroundColor: colors.controlFill, borderColor: typedNumber(draft, type) == null ? colors.error : colors.focusRing }]}
        />
      ) : type ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} accessibilityHint="Type the value" onPress={() => setDraft(String(type.value))} style={[styles.value, styles.tap, { borderColor: colors.border }]}>
          <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
            {value}
          </AppText>
        </Pressable>
      ) : (
        <AppText variant="bodyStrong" accessibilityLabel={`${label}: ${value}`} accessibilityLiveRegion="polite" style={[styles.value, styles.center]}>
          {value}
        </AppText>
      )}
      <IconButton icon="plus" accessibilityLabel={`More, ${label}`} {...more} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stacked: { flexWrap: 'wrap', justifyContent: 'space-between' },
  texts: { flex: 1, gap: 2 },
  full: { flexBasis: '100%' },
  value: { minWidth: 72 },
  center: { textAlign: 'center' },
  tap: { minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxs, borderRadius: radius.sm, borderWidth: borderWidth.hairline },
  // Sin alto de línea: en iOS descoloca el texto dentro del campo.
  input: { ...textStyles.bodyStrong, lineHeight: undefined, width: 72, minHeight: minTouchTarget, textAlign: 'center', borderRadius: radius.sm, borderWidth: borderWidth.hairline, outlineStyle: 'solid', outlineWidth: 0 },
});
