import { useId } from 'react';
import { Animated, Image, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/theme';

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

/** Opacidad del fondo de profundidad al fusionarse con la banda (decisión del usuario, a probar). */
const OVERLAY_OPACITY = 0.25;

export interface AmbientBackgroundProps {
  /** Fotografía de agua del tema (WebP del kit), 3:2, que se apaga hacia el color de base por abajo. */
  photo: ImageSourcePropType;
  /** Desplazamiento vertical del contenido. */
  scrollY: Animated.Value;
  /** Segunda foto 9:16 a pantalla completa, fija, que se fusiona con la banda a `OVERLAY_OPACITY` (Surface). */
  overlay?: ImageSourcePropType;
  /** Alto máximo de la banda: la foto se apaga del todo ahí. Para pantallas con otra capa opaca debajo. */
  maxHeight?: number;
}

/**
 * Entorno de fondo continuo de toda la pantalla, igual en Abyss y Surface: la foto del tema como
 * `Image` y, encima, una capa del color de base (`ambientBase`) que pasa de transparente a opaca;
 * al terminar opaca no hay corte con el fondo de la pantalla. En Surface, `overlay` añade encima el
 * fondo de profundidad al 45 %, igual en todas las pantallas.
 */
export function AmbientBackground({ photo, scrollY, overlay, maxHeight = Infinity }: AmbientBackgroundProps) {
  const { width, height: windowHeight } = useWindowDimensions();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const fadeId = `ambient-fade-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const photoHeight = Math.round(width * (2 / 3));
  const height = Math.min(photoHeight, Math.round(maxHeight));
  const translateY = scrollY.interpolate({
    inputRange: [0, 1000],
    outputRange: [0, reduceMotion ? 0 : -1000 * PARALLAX],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.root, { backgroundColor: colors.ambientBase }]} pointerEvents="none" aria-hidden>
      <Animated.View style={[styles.layer, { height, transform: [{ translateY }] }]}>
        {/* width/height explícitos: en web, sin ellos Image toma el tamaño intrínseco del bitmap. */}
        <Image source={photo} style={{ width, height: photoHeight }} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={fadeId} x1="0%" y1="0%" x2="0%" y2="100%">
              {FADE.map(([offset, opacity]) => (
                <Stop key={offset} offset={offset} stopColor={colors.ambientBase} stopOpacity={opacity} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="101%" fill={`url(#${fadeId})`} />
        </Svg>
      </Animated.View>
      {overlay ? (
        <Image source={overlay} style={{ position: 'absolute', top: 0, left: 0, width, height: windowHeight, opacity: OVERLAY_OPACITY }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.flatten(StyleSheet.absoluteFill), overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
