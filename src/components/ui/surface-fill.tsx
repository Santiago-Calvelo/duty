import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme, type SurfaceTone } from '@/theme';

/** Android descarta el alfa de `rgba()` en los degradados y los pinta opacos: va aparte, como `stopOpacity`. */
function stop(color: string) {
  const [, rgb, alpha] = color.match(/^rgba\((.+),\s*([\d.]+)\)$/) ?? [];
  return rgb ? { stopColor: `rgb(${rgb})`, stopOpacity: Number(alpha) } : { stopColor: color };
}

/**
 * Relleno tonal de una superficie: degradado vertical (la luz cae desde arriba) y, si el tono lo pide,
 * un resplandor ambiental suave centrado en el borde superior.
 * Es translúcido: deja pasar el entorno de fondo. Los ids son únicos por instancia.
 */
export function SurfaceFill({ tone = 'raised' }: { tone?: SurfaceTone }) {
  const { tones, scheme } = useTheme();
  const { fill, glow, glowColor } = tones[tone];
  // Id único por instancia: con ids repetidos, el navegador usa el primero del documento, y si está en una
  // pantalla oculta (Inicio se queda montada al navegar) el degradado no se pinta y la tarjeta queda transparente.
  const id = `sf-${scheme}-${tone}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    // En nativo, el 100% de un elemento absoluto descuenta el padding del padre: la vista sin padding evita que el relleno se corte.
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}-fill`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" {...stop(fill[0])} />
            <Stop offset="1" {...stop(fill[1])} />
          </LinearGradient>
          <RadialGradient id={`${id}-glow`} cx="50%" cy="0%" rx="75%" ry="85%">
            <Stop offset="0" stopColor={glowColor} stopOpacity={glow} />
            <Stop offset="1" stopColor={glowColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}-fill)`} />
        {glow > 0 ? <Rect width="100%" height="100%" fill={`url(#${id}-glow)`} /> : null}
      </Svg>
    </View>
  );
}
