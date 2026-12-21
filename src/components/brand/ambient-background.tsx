import { Animated, Image, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { colors } from '@/theme';

/** Opacidad de la capa de base sobre la foto, de arriba abajo (suavizada): termina opaca = sin borde. */
const FADE: readonly (readonly [offset: number, opacity: number])[] = [
  [0, 0],
  [0.18, 0.12],
  [0.36, 0.4],
  [0.54, 0.68],
  [0.72, 0.9],
  [0.88, 0.98],
  [1, 1],
];

/** Parallax: la luz sube más despacio que el contenido (0,4×); con “reducir movimiento” no se mueve. */
const PARALLAX = 0.4;

export interface AmbientBackgroundProps {
  /** Fotografía de agua (WebP del kit), 3:2, oscura por abajo. */
  photo: ImageSourcePropType;
  /** Desplazamiento vertical del contenido. */
  scrollY: Animated.Value;
}

/**
 * Entorno de fondo continuo de toda la pantalla. La foto va como `Image` nativa y encima una capa
 * con el color de base que pasa de transparente a opaca: al terminar opaca, la transición no deja
 * cortes. (Una máscara SVG sobre la imagen se probó y no carga bien en todos los navegadores.)
 */
export function AmbientBackground({ photo, scrollY }: AmbientBackgroundProps) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const photoHeight = Math.round(width * (2 / 3));
  const translateY = scrollY.interpolate({
    inputRange: [0, 1000],
    outputRange: [0, reduceMotion ? 0 : -1000 * PARALLAX],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root} pointerEvents="none" aria-hidden>
      <Animated.View style={[styles.photo, { height: photoHeight, transform: [{ translateY }] }]}>
        {/* width/height explícitos: en web, sin ellos Image toma el tamaño intrínseco del bitmap. */}
        <Image source={photo} style={{ width, height: photoHeight }} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Svg width={width} height={photoHeight} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="ambient-fade" x1="0%" y1="0%" x2="0%" y2="100%">
              {FADE.map(([offset, opacity]) => (
                <Stop key={offset} offset={offset} stopColor={colors.backgroundDeep} stopOpacity={opacity} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="101%" fill="url(#ambient-fade)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.flatten(StyleSheet.absoluteFill), backgroundColor: colors.backgroundDeep, overflow: 'hidden' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0 },
});
