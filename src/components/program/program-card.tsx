import { Pressable, StyleSheet, View } from 'react-native';

import { UnderwaterLight } from '@/components/brand/underwater-light';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { borderWidth, colors, radius, spacing } from '@/theme';

export interface ProgramCardProps {
  /** Rótulo superior, p. ej. “Programa activo”. */
  eyebrow: string;
  name: string;
  /** Contexto del ciclo, p. ej. “Mesociclo 02 · Semana 3 de 5”. */
  context: string;
  onPress: () => void;
}

/** Tarjeta principal del programa activo. Toda la tarjeta es el destino de navegación. */
export function ProgramCard({ eyebrow, name, context, onPress }: ProgramCardProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${eyebrow}: ${name}. ${context}`}
      accessibilityHint="Abre el detalle del programa"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <UnderwaterLight />
      <View style={styles.texts}>
        <AppText variant="secondary" color="textMuted">
          {eyebrow}
        </AppText>
        <AppText variant="screenTitle">{name}</AppText>
        <AppText variant="body" color="textMuted">
          {context}
        </AppText>
      </View>
      <View style={styles.chevron}>
        <Icon name="chevronRight" size={22} color={colors.textPrimary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 148,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  texts: { flex: 1, gap: 2 },
  chevron: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: borderWidth.hairline,
    borderColor: colors.borderStrong,
  },
});
