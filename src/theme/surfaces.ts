import type { ViewStyle } from 'react-native';

/**
 * Superficies de Duty: capas tonales dentro de un mismo entorno submarino.
 * La luz entra desde arriba: el borde superior es el más intenso, los laterales quedan
 * a media luz y el inferior se apaga; el relleno se aclara hacia arriba. Sin sombras ni desenfoque: la profundidad es tonal.
 */
const rim = (alpha: number) => `rgba(140, 213, 223, ${alpha})`;
const cyan = (alpha: number) => `rgba(53, 206, 221, ${alpha})`;

export const surfaceTones = {
  /** Panel principal: más cerca de la superficie que el fondo. */
  raised: {
    fill: ['rgba(10, 48, 66, 0.66)', 'rgba(3, 17, 26, 0.84)'],
    glow: 0.12,
    edges: { top: rim(0.32), right: rim(0.12), bottom: rim(0.04), left: rim(0.12) },
  },
  /** Pozo dentro de un panel (filas, listas): más oscuro, con la luz invertida (el borde inferior capta luz). */
  inset: {
    fill: ['rgba(2, 9, 14, 0.58)', 'rgba(2, 9, 14, 0.3)'],
    glow: 0,
    edges: { top: rim(0.04), right: rim(0.07), bottom: rim(0.13), left: rim(0.07) },
  },
  /** Elemento actual o destacado (hoy, semana en curso): relleno más claro y borde cian contenido. */
  active: {
    fill: ['rgba(14, 58, 78, 0.96)', 'rgba(8, 40, 56, 0.78)'],
    glow: 0.16,
    edges: { top: cyan(0.8), right: cyan(0.45), bottom: cyan(0.2), left: cyan(0.45) },
  },
  /** Selección de gráfico: una columna iluminada, casi sin borde. */
  well: {
    fill: ['rgba(140, 213, 223, 0.13)', 'rgba(140, 213, 223, 0.02)'],
    glow: 0,
    edges: { top: rim(0.2), right: rim(0.06), bottom: rim(0.02), left: rim(0.06) },
  },
} as const;

export type SurfaceTone = keyof typeof surfaceTones;

/** Colores de borde por lado según la luz. Requiere un ancho de borde en el estilo. */
export function edgeColors(tone: SurfaceTone): ViewStyle {
  const { top, right, bottom, left } = surfaceTones[tone].edges;
  return { borderTopColor: top, borderRightColor: right, borderBottomColor: bottom, borderLeftColor: left };
}

/** Anillo de foco: sustituye los cuatro lados (un `borderColor` no pisa los colores por lado). */
export function focusEdges(color: string): ViewStyle {
  return { borderTopColor: color, borderRightColor: color, borderBottomColor: color, borderLeftColor: color };
}
