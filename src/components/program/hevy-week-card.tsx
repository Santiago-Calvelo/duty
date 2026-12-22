import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { UnauthorizedError } from '@/api/client';
import { publishWeek, type PublishResult } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { Surface } from '@/components/ui/surface';
import { pendingRoutines } from '@/domain/program';
import type { Program } from '@/domain/types';
import { spacing, useTheme } from '@/theme';

const PROBLEM: Record<Exclude<PublishResult['status'], 'synced'>, string> = {
  conflict: 'Changed in Hevy since the last update. Not replaced.',
  not_found: 'This routine is no longer in your Hevy account.',
  rate_limited: 'Hevy is limiting requests. Try again in 5 minutes.',
  error: 'Hevy did not confirm the update. Try again.',
};

/** La semana actual en Hevy: qué falta enviar y el envío, siempre a pedido del usuario. */
export function useHevyWeek(program: Program, onChanged: () => Promise<unknown>) {
  const { signOut } = useAuth();
  const [sending, setSending] = useState<'all' | 'conflicts' | null>(null);
  const [results, setResults] = useState<PublishResult[]>([]);
  const [failed, setFailed] = useState(false);

  const week = program.currentWeek;
  const pending = pendingRoutines(program);
  const problems = results.filter((r) => r.status !== 'synced' && pending.some((p) => p.id === r.routineId));
  const conflicts = problems.filter((r) => r.status === 'conflict').map((r) => r.routineId);
  const edited = pending.every((r) => r.published?.week === week);

  const publish = async (overwrite: string[]) => {
    setSending(overwrite.length ? 'conflicts' : 'all');
    setFailed(false);
    try {
      setResults(await publishWeek(program.id, week, overwrite));
      await onChanged();
    } catch (err) {
      if (err instanceof UnauthorizedError) signOut();
      else setFailed(true);
    } finally {
      setSending(null);
    }
  };

  return {
    title: !pending.length ? `Week ${week} is in Hevy` : edited ? `Week ${week} changed since you sent it` : `Week ${week} is not in Hevy yet`,
    pending,
    problems,
    conflicts,
    failed,
    /** Todavía no se envió nada de este programa. */
    first: program.routines.every((r) => !r.published),
    sending,
    /** Queda algo que enviar sin reemplazar lo que cambió en Hevy. */
    canSend: pending.length > conflicts.length,
    send: () => publish([]),
    replace: () => publish(conflicts),
  };
}

export type HevyWeek = ReturnType<typeof useHevyWeek>;

/** Lo que el usuario tiene que saber antes o después de enviar: qué reemplaza, qué falló y los conflictos. */
export function HevyWeekNotes({ hevy }: { hevy: HevyWeek }) {
  return (
    <>
      {hevy.first ? (
        <AppText variant="secondary" color="textMuted">
          Sending replaces the weights, reps and sets of these routines in Hevy. Duty keeps the originals so you can restore them. RIR stays in Duty: Hevy has no field for it.
        </AppText>
      ) : null}
      {hevy.problems.map((r) => (
        <View key={r.routineId} accessibilityLiveRegion="polite">
          <AppText variant="bodyStrong">{r.title}</AppText>
          <AppText variant="secondary" color="warning">
            {PROBLEM[r.status as keyof typeof PROBLEM]}
          </AppText>
        </View>
      ))}
      {hevy.failed ? (
        <AppText variant="secondary" color="error" accessibilityLiveRegion="polite">
          Could not reach the server. Check your connection and try again.
        </AppText>
      ) : null}
      {hevy.conflicts.length ? <Button label="Replace with my plan" variant="secondary" loading={hevy.sending === 'conflicts'} disabled={hevy.sending === 'all'} onPress={hevy.replace} /> : null}
    </>
  );
}

export function SendWeekButton({ hevy, week }: { hevy: HevyWeek; week: number }) {
  return hevy.canSend ? <Button label={`Send week ${week} to Hevy`} loading={hevy.sending === 'all'} disabled={hevy.sending === 'conflicts'} onPress={hevy.send} /> : null;
}

/** Estado de la semana actual en Hevy, con su envío (Inicio). */
export function HevyWeekCard({ program, onChanged }: { program: Program; onChanged: () => Promise<unknown> }) {
  const { colors } = useTheme();
  const hevy = useHevyWeek(program, onChanged);
  if (program.phase === 'finished') return null;
  const { pending } = hevy;
  return (
    <Surface style={styles.card}>
      <SectionHeader
        title={hevy.title}
        subtitle={pending.length ? pending.map((r) => r.title).join(', ') : 'Your routines have the weights, reps and sets for this week.'}
        leading={<Icon name={pending.length ? 'link' : 'checkCircle'} size={24} color={pending.length ? colors.highlight : colors.success} />}
      />
      <HevyWeekNotes hevy={hevy} />
      <SendWeekButton hevy={hevy} week={program.currentWeek} />
    </Surface>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.sm } });
