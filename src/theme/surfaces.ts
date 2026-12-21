import type { ViewStyle } from 'react-native';

/**
 * Superficies de Duty: capas tonales dentro de un mismo entorno (submarino oscuro o agua clara).
 * La luz entra desde arriba: el borde superior es el más intenso, los laterales quedan a media
 * luz y el inferior se apaga; el relleno se aclara hacia arriba. Sin sombras ni desenfoque.
 */
export interface ToneSpec {
  /** Relleno de arriba abajo (translúcido). */
  fill: readonly [top: string, bottom: string];
  /** Resplandor ambiental en el borde superior (color y opacidad máxima). */
  glowColor: string;
  glow: number;
  edges: { top: string; right: string; bottom: string; left: string };
}

export type SurfaceTone = 'raised' | 'inset' | 'active' | 'well' | 'selected' | 'control';
export type ToneSet = Record<SurfaceTone, ToneSpec>;

const rim = (a: number) => `rgba(140, 213, 223, ${a})`;
const cyan = (a: number) => `rgba(53, 206, 221, ${a})`;

export const abyssTones: ToneSet = {
  /** Panel principal: más cerca de la superficie que el fondo. */
  raised: {
    fill: ['rgba(10, 48, 66, 0.66)', 'rgba(3, 17, 26, 0.84)'],
    glowColor: '#8CD5DF',
    glow: 0.12,
    edges: { top: rim(0.32), right: rim(0.12), bottom: rim(0.04), left: rim(0.12) },
  },
  /** Pozo dentro de un panel (filas, listas): más oscuro, con la luz invertida (el borde inferior capta luz). */
  inset: {
    fill: ['rgba(2, 9, 14, 0.58)', 'rgba(2, 9, 14, 0.3)'],
    glowColor: '#8CD5DF',
    glow: 0,
    edges: { top: rim(0.04), right: rim(0.07), bottom: rim(0.13), left: rim(0.07) },
  },
  /** Elemento actual o destacado (hoy, semana en curso): relleno más claro y borde cian contenido. */
  active: {
    fill: ['rgba(14, 58, 78, 0.96)', 'rgba(8, 40, 56, 0.78)'],
    glowColor: '#8CD5DF',
    glow: 0.16,
    edges: { top: cyan(0.8), right: cyan(0.45), bottom: cyan(0.2), left: cyan(0.45) },
  },
  /** Selección de gráfico: una columna iluminada, casi sin borde. */
  well: {
    fill: ['rgba(140, 213, 223, 0.13)', 'rgba(140, 213, 223, 0.02)'],
    glowColor: '#8CD5DF',
    glow: 0,
    edges: { top: rim(0.2), right: rim(0.06), bottom: rim(0.02), left: rim(0.06) },
  },
  /** Control sin seleccionar (botones, segmentos): algo más denso que los paneles (≈0,7). */
  control: {
    fill: ['rgba(12, 52, 70, 0.76)', 'rgba(7, 35, 48, 0.7)'],
    glowColor: '#8CD5DF',
    glow: 0.1,
    edges: { top: rim(0.32), right: rim(0.14), bottom: rim(0.06), left: rim(0.14) },
  },
  /** Control seleccionado: cian sólido; borde de un solo color para que las esquinas redondeen igual. */
  selected: {
    fill: ['rgba(63, 211, 225, 1)', 'rgba(43, 191, 207, 1)'],
    glowColor: '#E3F5F5',
    glow: 0.3,
    edges: { top: 'rgba(140, 213, 223, 0.7)', right: 'rgba(140, 213, 223, 0.7)', bottom: 'rgba(140, 213, 223, 0.7)', left: 'rgba(140, 213, 223, 0.7)' },
  },
};

const ink = (a: number) => `rgba(10, 95, 112, ${a})`;
const teal = (a: number) => `rgba(11, 124, 137, ${a})`;
const aqua = (a: number) => `rgba(24, 160, 178, ${a})`;

/** Agua clara: paneles casi blancos con borde de tinta turquesa; la luz sigue cayendo desde arriba. */
export const surfaceTones: ToneSet = {
  raised: {
    fill: ['rgba(255, 255, 255, 0.38)', 'rgba(236, 248, 250, 0.3)'],
    glowColor: '#FFFFFF',
    glow: 0.15,
    edges: { top: 'rgba(255, 255, 255, 0.95)', right: ink(0.16), bottom: ink(0.22), left: ink(0.16) },
  },
  inset: {
    fill: ['rgba(190, 232, 241, 0.6)', 'rgba(222, 244, 249, 0.5)'],
    glowColor: '#FFFFFF',
    glow: 0,
    edges: { top: aqua(0.32), right: aqua(0.24), bottom: aqua(0.24), left: aqua(0.24) },
  },
  active: {
    fill: ['rgba(184, 232, 242, 0.95)', 'rgba(214, 243, 249, 0.9)'],
    glowColor: '#FFFFFF',
    glow: 0.5,
    edges: { top: aqua(0.9), right: aqua(0.7), bottom: aqua(0.6), left: aqua(0.7) },
  },
  well: {
    fill: ['rgba(11, 124, 137, 0.12)', 'rgba(11, 124, 137, 0.02)'],
    glowColor: '#FFFFFF',
    glow: 0,
    edges: { top: teal(0.22), right: teal(0.08), bottom: teal(0.02), left: teal(0.08) },
  },
  control: {
    fill: ['rgba(255, 255, 255, 0.5)', 'rgba(234, 246, 248, 0.42)'],
    glowColor: '#FFFFFF',
    glow: 0.4,
    edges: { top: 'rgba(255, 255, 255, 1)', right: ink(0.18), bottom: ink(0.24), left: ink(0.18) },
  },
  selected: {
    fill: ['rgba(31, 178, 190, 1)', 'rgba(10, 142, 156, 1)'],
    glowColor: '#FFFFFF',
    glow: 0.22,
    edges: { top: 'rgba(120, 206, 218, 0.9)', right: 'rgba(120, 206, 218, 0.9)', bottom: 'rgba(120, 206, 218, 0.9)', left: 'rgba(120, 206, 218, 0.9)' },
  },
};

/** Colores de borde por lado según la luz. Requiere un ancho de borde en el estilo. */
export function edgesOf(spec: ToneSpec): ViewStyle {
  const { top, right, bottom, left } = spec.edges;
  return { borderTopColor: top, borderRightColor: right, borderBottomColor: bottom, borderLeftColor: left };
}

/** Anillo de foco: sustituye los cuatro lados (un `borderColor` no pisa los colores por lado). */
export function focusEdges(color: string): ViewStyle {
  return { borderTopColor: color, borderRightColor: color, borderBottomColor: color, borderLeftColor: color };
}
