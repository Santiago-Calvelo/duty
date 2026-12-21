import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { borderWidth, colors, radius, spacing } from '@/theme';

export type SurfaceTone = 'surface' | 'interactive' | 'raised';

export interface SurfaceProps extends ViewProps {
  tone?: SurfaceTone;
  /** Borde de énfasis (elemento seleccionado / acción actual). */
  emphasized?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

const TONE_BG: Record<SurfaceTone, string> = {
  surface: colors.surface,
  interactive: colors.surfaceInteractive,
  raised: colors.surfaceRaised,
};

/** Contenedor tonal con borde fino. La profundidad se logra con capas, no con sombras. */
export function Surface({ tone = 'surface', emphasized = false, padded = true, style, ...rest }: SurfaceProps) {
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { backgroundColor: TONE_BG[tone], borderColor: emphasized ? colors.primary : colors.border },
        padded && styles.padded,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  padded: { padding: spacing.md },
});
