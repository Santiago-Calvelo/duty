import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { surfaceTones, type SurfaceTone } from '@/theme';

/**
 * Relleno tonal de una superficie: degradado vertical (la luz cae desde arriba) y, si el tono lo pide,
 * un resplandor ambiental suave centrado en el borde superior.
 * Es translúcido: deja pasar el entorno de fondo. Los ids son fijos por tono (definición idéntica).
 */
export function SurfaceFill({ tone = 'raised' }: { tone?: SurfaceTone }) {
  const { fill, glow } = surfaceTones[tone];
  const id = `sf-${tone}`;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Defs>
        <LinearGradient id={`${id}-fill`} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0" stopColor={fill[0]} />
          <Stop offset="1" stopColor={fill[1]} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="50%" cy="0%" rx="75%" ry="85%">
          <Stop offset="0" stopColor="#8CD5DF" stopOpacity={glow} />
          <Stop offset="1" stopColor="#8CD5DF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id}-fill)`} />
      {glow > 0 ? <Rect width="100%" height="100%" fill={`url(#${id}-glow)`} /> : null}
    </Svg>
  );
}
