import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';

import { palette } from '@/theme';

export interface UnderwaterLightProps {
  /** Intensidad global 0–1. Debe ser sutil: la decoración se subordina a los datos. */
  intensity?: number;
}

/**
 * Haces de luz y corrientes abstractas en SVG vectorial. Decorativo: oculto para
 * lectores de pantalla, no interactivo, estático (sin movimiento perpetuo).
 * No sustituye la fotografía de orca de marca (ver docs/frontend-mobile-v1.md).
 */
export function UnderwaterLight({ intensity = 1 }: UnderwaterLightProps) {
  const id = `uw-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox="0 0 400 200"
      preserveAspectRatio="xMaxYMin slice"
      pointerEvents="none"
      aria-hidden
    >
      <Defs>
        <LinearGradient id={`${id}-ray`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.glacialCyan} stopOpacity={0.2 * intensity} />
          <Stop offset="1" stopColor={palette.glacialCyan} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}-glow`} x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.oceanCyan} stopOpacity={0.35 * intensity} />
          <Stop offset="1" stopColor={palette.oceanCyan} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Polygon points="400,0 400,200 120,0" fill={`url(#${id}-glow)`} />
      <Polygon points="300,0 340,0 230,200 170,200" fill={`url(#${id}-ray)`} />
      <Polygon points="350,0 380,0 330,200 290,200" fill={`url(#${id}-ray)`} />
      <Polygon points="250,0 270,0 150,170 120,170" fill={`url(#${id}-ray)`} />
      <Path
        d="M170 150C230 120 290 140 340 96S400 70 420 52"
        stroke={palette.glacialCyan}
        strokeOpacity={0.14 * intensity}
        strokeWidth={1}
        fill="none"
      />
      <Path
        d="M200 172C250 146 310 164 360 122S420 98 440 84"
        stroke={palette.glacialCyan}
        strokeOpacity={0.1 * intensity}
        strokeWidth={1}
        fill="none"
      />
    </Svg>
  );
}
