import { useId } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { oceanHeader, pickImage } from '@/media/images';
import { useTheme } from '@/theme';

/** Fracción de la altura de pantalla que ocupa el suelo. */
export const FLOOR = 0.45;
/** Atenúa el brillo de las cáusticas (el filtro `brightness` no es portable). */
const DIM = 0.8;

/** Opacidad de la capa de base sobre la foto, de arriba abajo: el suelo se funde con el fondo hacia arriba. */
const FADE: readonly (readonly [offset: number, opacity: number])[] = [
  [0, 1],
  [0.4, 0.7],
  [0.75, 0.2],
  [1, 0],
];

/**
 * Suelo marino de Abyss: la foto de cáusticas volteada para que la luz quede abajo, atenuada y
 * fundida con el fondo. Decorativo, fijo y sin animación.
 */
export function SeaFloor() {
  const { width, height: screen } = useWindowDimensions();
  const { colors } = useTheme();
  const fadeId = `sea-floor-fade-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const height = Math.round(screen * FLOOR);
  // Las cáusticas ocupan el tercio superior de la foto (3:2) y la foto se voltea: se agranda para que
  // esa franja llene la mitad del suelo y se ancla a la derecha, donde está lo más luminoso.
  const imageHeight = Math.round(height * 1.7);
  const imageWidth = Math.round(imageHeight * 1.5);

  return (
    <View style={[styles.root, { height }]} pointerEvents="none" aria-hidden>
      <Image
        source={pickImage(oceanHeader, imageWidth)}
        style={{ position: 'absolute', right: 0, bottom: 0, width: imageWidth, height: imageHeight, opacity: DIM, transform: [{ scaleY: -1 }] }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
