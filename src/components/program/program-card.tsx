import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { borderWidth, createStyles, radius, spacing, useTheme } from '@/theme';

export interface ProgramCardProps {
  /** Rótulo superior, p. ej. “Programa activo”. */
  eyebrow: string;
  name: string;
  /** Contexto del ciclo, p. ej. “Mesociclo 02 · Semana 3 de 5”. */
  context: string;
  /** Fotografía del programa (orca a la derecha); el texto va a la izquierda sobre la zona oscura de la propia foto. */
  image: ImageSourcePropType;
  onPress: () => void;
}

/**
 * Tarjeta del programa activo. La foto va tal cual, con su iluminación natural y sin ningún filtro encima. Toda la tarjeta navega.
 */
export function ProgramCard({ eyebrow, name, context, image, onPress }: ProgramCardProps) {
  const styles = useStyles();
  const { colors, edge } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${eyebrow}: ${name}. ${context}`}
      accessibilityHint="Opens the program details"
      onPress={onPress}
      style={({ pressed }) => [styles.card, edge('raised'), pressed && styles.pressed]}
    >
      <View style={StyleSheet.absoluteFill}>
        <Image source={image} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors aria-hidden />
      </View>
      <View style={styles.texts}>
        <AppText variant="secondary" style={{ color: colors.photoTextMuted }}>
          {eyebrow}
        </AppText>
        <AppText variant="screenTitle" style={{ color: colors.photoText }}>
          {name}
        </AppText>
        <AppText variant="body" style={{ color: colors.photoTextMuted }}>
          {context}
        </AppText>
      </View>
      <View style={styles.chevron}>
        <Icon name="chevronRight" size={22} color={colors.photoText} />
      </View>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  card: {
    minHeight: 192,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    backgroundColor: '#02090E',
    overflow: 'hidden',
  },
  // width/height explícitos: en web, sin ellos Image toma el tamaño intrínseco del bitmap.
  // Va dentro de una vista sin padding: en nativo, el 100% de un elemento absoluto descuenta el padding del padre.
  image: { width: '100%', height: '100%' },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  texts: { flex: 1, gap: 2 },
  chevron: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.photoControlFill,
    borderWidth: borderWidth.hairline,
    borderColor: t.colors.photoControlEdge,
  },
}));
