/**
 * Colores de Duty.
 *
 * `palette`: primitivos aprobados (duty-design/references/design-tokens.md) más los valores
 * provisionales marcados como tal. Los componentes NO importan `palette`: usan los alias
 * semánticos del tema (`useTheme().colors`).
 *
 * `abyssColors` es la identidad aprobada. `surfaceColors` es una variante derivada de la referencia
 * clara que aportó el usuario; sus valores son provisionales (no son cambios de marca aprobados).
 */
export const palette = {
  // Aprobados (brand board)
  orcaBlack: '#02090E',
  abyss: '#03111C',
  deepOcean: '#062331',
  pelagicBlue: '#0B4158',
  oceanCyan: '#247E96',
  glacialCyan: '#8CD5DF',
  orcaWhite: '#E3F5F5',
  // Aprobado en el brand board como "Interactivo"
  interactive: '#12354A',
  // Provisionales (propuestos por la skill; no son cambios de marca aprobados)
  mutedText: '#9AB8C3',
  primaryAction: '#35CEDD',
  border: '#17404F',
  warning: '#F3BD68',
  error: '#FF9292',
  success: '#67D9C3',
} as const;

export const abyssColors = {
  // Primitivos tonales; las superficies con luz ambiental viven en `surfaces.ts`
  background: palette.abyss,
  backgroundDeep: palette.orcaBlack,
  surface: palette.deepOcean,
  surfaceInteractive: palette.interactive,
  surfaceRaised: palette.pelagicBlue,

  // Texto
  textPrimary: palette.orcaWhite,
  textMuted: palette.mutedText,
  textOnPrimary: palette.orcaBlack,

  // Acción y énfasis
  primary: palette.primaryAction,
  accent: palette.oceanCyan,
  highlight: palette.glacialCyan,
  focusRing: palette.glacialCyan,

  // Bordes
  border: palette.border,
  borderStrong: palette.oceanCyan,

  // Estado (siempre acompañados de icono/texto; nunca solo color)
  success: palette.success,
  warning: palette.warning,
  error: palette.error,
  inProgress: palette.primaryAction,
  planned: palette.mutedText,

  // Series de gráficos
  chartPlanned: palette.oceanCyan,
  chartPlannedActive: palette.glacialCyan,
  /** Barra de la semana elegida: más clara, pero con contraste para la línea que la cruza (provisional). */
  chartSelected: '#35A9BE',
  chartGrid: palette.border,
  pointFill: palette.orcaBlack,

  // Entorno: color al que se apaga la foto de fondo (= fondo de la pantalla por debajo)
  ambientBase: palette.orcaBlack,

  // Controles
  controlFill: 'rgba(8, 34, 47, 0.76)',
  controlPressed: 'rgba(18, 53, 74, 0.55)',
  rimLight: 'rgba(227, 245, 245, 0.55)',
  rimShade: 'rgba(2, 9, 14, 0.28)',
  navFill: 'rgba(3, 17, 28, 0.94)',
  chipFill: 'rgba(2, 9, 14, 0.55)',
  chipBorder: 'rgba(140, 213, 223, 0.25)',
  playFill: 'rgba(36, 126, 150, 0.45)',
  playIcon: palette.primaryAction,
  playEdge: 'rgba(140, 213, 223, 0.35)',

  // Sobre fotografía (la tarjeta del programa es oscura en ambos modos)
  photoText: palette.orcaWhite,
  photoTextMuted: palette.mutedText,
  photoControlFill: 'rgba(6, 35, 49, 0.72)',
  photoControlEdge: 'rgba(140, 213, 223, 0.45)',
} as const;

export type ColorSet = { [K in keyof typeof abyssColors]: string };
export type ColorToken = keyof ColorSet;

export const surfaceColors: ColorSet = {
  background: '#E8F7FA',
  backgroundDeep: '#D2EBF0',
  surface: '#F4FAFB',
  surfaceInteractive: '#DDF0F3',
  surfaceRaised: '#FFFFFF',

  textPrimary: '#06222E',
  textMuted: '#2F5463',
  textOnPrimary: '#FFFFFF',

  primary: '#06596A',
  accent: '#17748C',
  highlight: '#08818F',
  focusRing: '#06596A',

  border: '#BCDCE2',
  borderStrong: '#3A91A1',

  success: '#075F52',
  warning: '#8A5200',
  error: '#B3261E',
  inProgress: '#06596A',
  planned: '#2F5463',

  chartPlanned: '#2D93A2',
  chartPlannedActive: '#0B8795',
  chartSelected: '#06596A',
  chartGrid: '#BCDCE2',
  pointFill: '#FFFFFF',

  ambientBase: '#E8F7FA',

  controlFill: 'rgba(244, 250, 251, 0.5)',
  controlPressed: 'rgba(11, 124, 137, 0.12)',
  rimLight: 'rgba(255, 255, 255, 0.75)',
  rimShade: 'rgba(4, 70, 84, 0.35)',
  navFill: 'rgba(244, 251, 252, 0.94)',
  chipFill: 'rgba(20, 160, 176, 0.14)',
  chipBorder: 'rgba(14, 140, 156, 0.4)',
  playFill: '#0E98A6',
  playIcon: '#FFFFFF',
  playEdge: 'rgba(255, 255, 255, 0.7)',

  photoText: palette.orcaWhite,
  photoTextMuted: '#B3CED6',
  photoControlFill: 'rgba(6, 35, 49, 0.72)',
  photoControlEdge: 'rgba(140, 213, 223, 0.45)',
};
