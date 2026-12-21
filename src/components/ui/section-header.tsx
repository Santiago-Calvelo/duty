import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** Contenido a la derecha (estado, fecha…). */
  trailing?: ReactNode;
  leading?: ReactNode;
}

export function SectionHeader({ title, subtitle, trailing, leading }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      {leading}
      <View style={styles.texts}>
        <AppText variant="section" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="secondary" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  texts: { flex: 1, gap: 2 },
});
