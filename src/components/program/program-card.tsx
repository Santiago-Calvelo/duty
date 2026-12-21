import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';

import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { SVG } from '@/media/svg-sources';
import { borderWidth, colors, edgeColors, radius, spacing } from '@/theme';

export interface ProgramCardProps {
  /** Rótulo superior, p. ej. “Programa activo”. */
  eyebrow: string;
  name: string;
  /** Contexto del ciclo, p. ej. “Mesociclo 02 · Semana 3 de 5”. */
  context: string;
  /** Fotografía del programa (orca a la derecha); el texto va a la izquierda sobre el scrim. */
  image: ImageSourcePropType;
  onPress: () => void;
}

/**
 * Tarjeta del programa activo. La foto no es un recuadro: el scrim del kit protege el texto, una
 * viñeta apaga los bordes hacia el tono del entorno y una caída inferior asienta el título.
 * Toda la tarjeta navega.
 */
export function ProgramCard({ eyebrow, name, context, image, onPress }: ProgramCardProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${eyebrow}: ${name}. ${context}`}
      accessibilityHint="Abre el detalle del programa"
      onPress={onPress}
      style={({ pressed }) => [styles.card, edgeColors('raised'), pressed && styles.pressed]}
    >
      <Image source={image} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors aria-hidden />
      <SvgXml
        xml={SVG['ambient/hero-scrim'].xml}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
        aria-hidden
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
        <Defs>
          <RadialGradient id="hero-vignette" cx="62%" cy="42%" rx="72%" ry="80%">
            <Stop offset="0.55" stopColor="#02090E" stopOpacity={0} />
            <Stop offset="1" stopColor="#02090E" stopOpacity={0.6} />
          </RadialGradient>
          <LinearGradient id="hero-floor" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0.5" stopColor="#02090E" stopOpacity={0} />
            <Stop offset="1" stopColor="#02090E" stopOpacity={0.55} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hero-vignette)" />
        <Rect width="100%" height="100%" fill="url(#hero-floor)" />
      </Svg>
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
    minHeight: 192,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: borderWidth.hairline,
    backgroundColor: colors.backgroundDeep,
    overflow: 'hidden',
  },
  // width/height explícitos: en web, sin ellos Image toma el tamaño intrínseco del bitmap.
  image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  texts: { flex: 1, gap: 2 },
  chevron: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 35, 49, 0.72)',
    borderWidth: borderWidth.hairline,
    ...edgeColors('active'),
  },
});
