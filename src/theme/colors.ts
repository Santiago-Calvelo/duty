/**
 * Colores de Duty.
 *
 * `palette`: primitivos aprobados (duty-design/references/design-tokens.md) más los
 * valores provisionales marcados como tal. Los componentes NO deben importar
 * `palette`: usan los alias semánticos de `colors`.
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

export const colors = {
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
  chartGrid: palette.border,
} as const;

export type ColorToken = keyof typeof colors;
