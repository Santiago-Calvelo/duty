import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { KIND_LABEL, type WeekPlace } from '@/domain/planner';
import { borderWidth, createStyles, minTouchTarget, radius, spacing } from '@/theme';

/** En qué semana del primer mesociclo arranca, para quien ya venía entrenando. */
export function StartWeek({ places, value, onChange }: { places: WeekPlace[]; value: number; onChange: (week: number) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.block}>
      <SectionHeader title="Start with" subtitle={value === 1 ? 'Already in the middle of a block? Pick the week you are on.' : `Week ${value > 2 ? `1 to ${value - 1} count` : '1 counts'} as already done.`} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Start with week" style={styles.row}>
        {places.map((p, i) => {
          const checked = value === i + 1;
          return (
            <Pressable key={i} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} onPress={() => onChange(i + 1)} style={({ pressed }) => [styles.chip, checked && styles.checked, pressed && { opacity: 0.8 }]}>
              <AppText variant="label" color={checked ? 'textOnPrimary' : 'textPrimary'}>
                {`${i + 1} · ${KIND_LABEL[p.kind]}`}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  block: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.pill, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: t.colors.controlFill },
  checked: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
}));
