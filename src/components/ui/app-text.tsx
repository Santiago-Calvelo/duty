import { Text, type TextProps } from 'react-native';

import { maxFontScale, textStyles, useTheme, type ColorToken, type TextStyleToken } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TextStyleToken;
  color?: ColorToken;
}

const METRIC_VARIANTS: TextStyleToken[] = ['metric', 'metricSmall'];

/** Único componente de texto de la app: aplica estilos tipográficos y colores semánticos. */
export function AppText({ variant = 'body', color = 'textPrimary', style, maxFontSizeMultiplier, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const isMetric = METRIC_VARIANTS.includes(variant);
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (isMetric ? maxFontScale.metric : maxFontScale.default)}
      style={[textStyles[variant], { color: colors[color] }, style]}
    />
  );
}
