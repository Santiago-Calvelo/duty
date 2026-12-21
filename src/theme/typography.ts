import type { TextStyle } from 'react-native';

/**
 * Tipografía: Space Grotesk (marca/titulares), Geist (interfaz), IBM Plex Mono (métricas).
 * Los nombres de familia corresponden a las fuentes cargadas en `use-duty-fonts.ts`.
 * Si una fuente no carga, React Native usa la fuente del sistema (no se bloquea el render).
 */
export const fontFamily = {
  heading: 'SpaceGrotesk_600SemiBold',
  headingBold: 'SpaceGrotesk_700Bold',
  body: 'Geist_400Regular',
  bodyMedium: 'Geist_500Medium',
  bodySemiBold: 'Geist_600SemiBold',
  mono: 'IBMPlexMono_500Medium',
  monoRegular: 'IBMPlexMono_400Regular',
} as const;

/** Numerales tabulares para alinear cifras. */
const tabular: Pick<TextStyle, 'fontVariant'> = { fontVariant: ['tabular-nums'] };

export const textStyles = {
  screenTitle: { fontFamily: fontFamily.headingBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  section: { fontFamily: fontFamily.heading, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamily.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 22 },
  secondary: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  secondaryStrong: { fontFamily: fontFamily.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fontFamily.bodyMedium, fontSize: 14, lineHeight: 20 },
  metric: { fontFamily: fontFamily.headingBold, fontSize: 36, lineHeight: 42, letterSpacing: -0.5, ...tabular },
  metricSmall: { fontFamily: fontFamily.headingBold, fontSize: 24, lineHeight: 30, ...tabular },
  data: { fontFamily: fontFamily.monoRegular, fontSize: 13, lineHeight: 18, ...tabular },
  dataStrong: { fontFamily: fontFamily.mono, fontSize: 14, lineHeight: 20, ...tabular },
} as const satisfies Record<string, TextStyle>;

export type TextStyleToken = keyof typeof textStyles;

/** Límite de escalado para cifras grandes: mantiene el diseño sin romper accesibilidad. */
export const maxFontScale = {
  metric: 1.4,
  default: 2,
} as const;
