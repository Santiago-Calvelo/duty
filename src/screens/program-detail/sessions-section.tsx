import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SessionCard } from '@/components/program/session-card';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { weekAxisLabel } from '@/domain/format';
import { sessionsForWeek } from '@/domain/metrics';
import type { Program } from '@/domain/types';
import { spacing } from '@/theme';

/** Sesiones por semana. El selector de semana es un segundo control segmentado funcional. */
export function SessionsSection({ program }: { program: Program }) {
  const [week, setWeek] = useState(program.currentWeek);
  const options: SegmentOption<string>[] = program.weeks.map((w) => ({ value: String(w.index), label: weekAxisLabel(w.index) }));
  const sessions = sessionsForWeek(program, week);

  return (
    <Surface style={styles.card}>
      <SectionHeader title="Sesiones" subtitle={`Semana ${week}${week === program.currentWeek ? ' · actual' : ''}`} />
      <SegmentedControl options={options} value={String(week)} onChange={(v) => setWeek(Number(v))} accessibilityLabel="Semana" />
      <View style={styles.list}>
        {sessions.length > 0 ? (
          sessions.map((s) => <SessionCard key={s.id} session={s} />)
        ) : (
          <AppText variant="body" color="textMuted" accessibilityRole="summary">
            {`Las sesiones de ${weekAxisLabel(week)} no están detalladas en los datos de ejemplo.`}
          </AppText>
        )}
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  list: { gap: spacing.xs },
});
