/** Espaciado, radios, bordes y tamaños táctiles. Base de 4 unidades. */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const borderWidth = {
  hairline: 1,
  focus: 2,
} as const;

/** Margen lateral de pantalla (16–20 según la skill). */
export const screenInset = spacing.md;

/** Objetivo táctil mínimo: 48dp (Android) ≥ 44pt (iOS). */
export const minTouchTarget = 48;

export const iconSize = {
  sm: 18,
  md: 24,
  lg: 28,
} as const;

/** Ancho máximo del contenido: evita estirar la UI en pantallas anchas (web/tablet). */
export const maxContentWidth = 560;

export const iconStroke = 1.75;
