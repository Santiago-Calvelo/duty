import { Pressable } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { SurfaceFill } from '@/components/ui/surface-fill';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

export function RoutinePill({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { edge } = useTheme();
  const tone = checked ? 'selected' : 'control';
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} aria-checked={checked} onPress={onPress} style={({ pressed }) => [styles.pill, edge(tone), pressed && { opacity: 0.85 }]}>
      <SurfaceFill tone={tone} />
      <AppText variant="label" color={checked ? 'textOnPrimary' : 'textPrimary'} style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = createStyles(() => ({
  pill: { flexGrow: 1, minWidth: 88, maxWidth: '100%', minHeight: minTouchTarget, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: borderWidth.hairline, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  text: { textAlign: 'center' },
}));
