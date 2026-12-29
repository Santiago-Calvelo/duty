import { useState } from 'react';
import { Image, View } from 'react-native';

import type { RoutineExercise as Exercise, RoutineSet } from '@/api/hevy';
import { Icon, type IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { formatClock, formatRest, setLabels } from '@/domain/format';
import { weightUnit } from '@/domain/units';
import { borderWidth, createStyles, fontFamily, radius, screenInset, spacing, useTheme, type ColorToken } from '@/theme';

const num = (n: number) => String(Math.round(n * 100) / 100);

interface Column {
  label: string;
  icon?: IconName;
  value: (s: RoutineSet) => string | null;
}

const REPS: Column = {
  label: 'REPS',
  value: (s) => (s.repRange ? `${s.repRange.start ?? '?'}–${s.repRange.end ?? '?'}` : s.reps != null ? String(s.reps) : null),
};

const COLUMNS: Column[] = [
  { get label() { return weightUnit().toUpperCase(); }, icon: 'dumbbell', value: (s) => (s.weightKg != null ? num(s.weightKg) : null) },
  { label: 'METERS', value: (s) => (s.distanceMeters != null ? num(s.distanceMeters) : null) },
  REPS,
  { label: 'TIME', value: (s) => (s.durationSeconds != null ? formatClock(s.durationSeconds) : null) },
  { label: 'RIR', value: (s) => (s.rir != null ? num(s.rir) : null) },
  { label: 'RPE', value: (s) => (s.rpe != null ? num(s.rpe) : null) },
];

export const SET_TYPE: Record<string, { name: string; color: ColorToken }> = {
  warmup: { name: 'Warm-up set', color: 'warning' },
  dropset: { name: 'Drop set', color: 'primary' },
  failure: { name: 'Failure set', color: 'error' },
};

function Thumbnail({ uri }: { uri: string | null }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  return uri && !failed ? (
    <Image source={{ uri }} style={styles.thumbnail} onError={() => setFailed(true)} accessible={false} />
  ) : (
    <View style={[styles.thumbnail, styles.placeholder]}>
      <Icon name="dumbbell" size={22} color={colors.highlight} />
    </View>
  );
}

/** Un ejercicio de una rutina con la disposición de Hevy (descanso y tabla de sets). Solo lectura; se usa en toda la app. */
export function RoutineExercise({ exercise }: { exercise: Exercise }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { sets, restSeconds, supersetId } = exercise;
  const used = COLUMNS.filter((c) => sets.some((s) => c.value(s) != null));
  const columns = used.length > 0 ? used : [REPS];
  const labels = setLabels(sets.map((s) => s.type));

  return (
    <View style={styles.exercise}>
      <View style={styles.title}>
        <Thumbnail uri={exercise.thumbnailUrl} />
        <AppText variant="section" color="primary" accessibilityRole="header" style={styles.flex}>
          {exercise.title}
        </AppText>
      </View>
      {supersetId != null ? (
        <AppText variant="secondaryStrong" color="highlight">
          {`Superset ${supersetId + 1}`}
        </AppText>
      ) : null}
      {exercise.notes.map((n, i) => (
        <AppText key={i} color="textMuted">
          {n}
        </AppText>
      ))}
      <View style={styles.rest}>
        <Icon name="clock" size={20} color={colors.primary} />
        <AppText variant="bodyStrong" color="primary">
          {`Rest Timer: ${restSeconds ? formatRest(restSeconds) : 'OFF'}`}
        </AppText>
      </View>

      <View>
        <View style={styles.row} aria-hidden>
          <AppText variant="secondary" color="textMuted" style={styles.set}>
            SET
          </AppText>
          {columns.map((c) => (
            <View key={c.label} style={styles.heading}>
              {c.icon ? <Icon name={c.icon} size={16} color={colors.textMuted} /> : null}
              <AppText variant="secondary" color="textMuted">
                {c.label}
              </AppText>
            </View>
          ))}
        </View>
        {sets.map((s, i) => {
          const type = SET_TYPE[s.type];
          const spoken = columns.map((c) => `${c.value(s) ?? 'no'} ${c.label.toLowerCase()}`).join(', ');
          return (
            <View key={s.index} accessible accessibilityLabel={`${type?.name ?? `Set ${labels[i]}`}: ${spoken}`} style={[styles.row, i % 2 === 0 && styles.stripe]}>
              <View style={[styles.set, styles.badge]}>
                <AppText variant="label" color={type?.color} style={styles.strong}>
                  {labels[i]}
                </AppText>
              </View>
              {columns.map((c) => (
                <AppText key={c.label} style={[styles.value, styles.strong]}>
                  {c.value(s) ?? '–'}
                </AppText>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  exercise: { gap: spacing.xs },
  flex: { flex: 1 },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumbnail: { width: 44, height: 44, borderRadius: 22, borderWidth: borderWidth.hairline, borderColor: t.colors.border, backgroundColor: '#FFFFFF' },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.controlFill },
  rest: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xxs },
  // A sangre como en Hevy: compensa el margen lateral de `Screen`.
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginHorizontal: -screenInset, paddingHorizontal: screenInset },
  stripe: { backgroundColor: t.colors.controlPressed },
  set: { width: 40, textAlign: 'center' },
  badge: { minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: t.colors.surfaceInteractive },
  heading: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xxs },
  value: { flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] },
  strong: { fontFamily: fontFamily.bodySemiBold },
}));
