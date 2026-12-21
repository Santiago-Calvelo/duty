import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { borderWidth, radius, spacing, useTheme, type SurfaceTone } from '@/theme';

import { SurfaceFill } from './surface-fill';

export interface SurfaceProps extends ViewProps {
  tone?: SurfaceTone;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Contenedor tonal del entorno submarino. La profundidad sale del relleno con luz ambiental y de
 * bordes que se intensifican hacia la luz; no usa sombras ni desenfoque.
 */
export function Surface({ tone = 'raised', padded = true, style, children, ...rest }: SurfaceProps) {
  const { edge } = useTheme();
  return (
    <View {...rest} style={[styles.base, edge(tone), padded && styles.padded, style]}>
      <SurfaceFill tone={tone} />
      {children}
    </View>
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
