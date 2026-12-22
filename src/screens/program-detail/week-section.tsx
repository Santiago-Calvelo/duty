import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { getWeekReview, type WeekExercise } from '@/api/programs';
import { AdjustExercise } from '@/components/program/adjust-exercise';
import { HevyWeekNotes, type HevyWeek } from '@/components/program/hevy-week-card';
import { WeekChanges } from '@/components/program/week-changes';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatRir } from '@/domain/format';
import { sessionsForWeek } from '@/domain/metrics';
import type { Program, WeekPlan } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';

/** `RIR 2: stop each set 2 reps before failure`. */
function effortText({ rir, deload }: WeekPlan): string | null {
  const text = rir && `${formatRir(rir)}: stop each set ${rir.min === rir.max ? `${rir.min} ${rir.min === 1 ? 'rep' : 'reps'}` : `${rir.min} to ${rir.max} reps`} before failure`;
  return deload ? ['Deload week, to recover', text].filter(Boolean).join('. ') : text;
}

export interface WeekSectionProps {
  program: Program;
  week: number;
  hevy: HevyWeek;
  onChanged: () => Promise<unknown>;
  onBackToCurrent: () => void;
}

/** Una semana: qué cambia respecto a la anterior. La actual se envía a Hevy; las pasadas solo se miran. */
export function WeekSection({ program, week, hevy, onChanged, onBackToCurrent }: WeekSectionProps) {
  const router = useRouter();
  const [adjusting, setAdjusting] = useState<WeekExercise | null>(null);
  const { data: review, failed, reload } = useApiData(useCallback(() => getWeekReview(program.id, week), [program.id, week]));
  const plan = program.weeks[week - 1];
  const isCurrent = week === program.currentWeek;
  const readOnly = plan.status === 'completed';

  const openSession = (routineId: string) => {
    const session = sessionsForWeek(program, week).find((s) => s.routineId === routineId);
    if (session) router.push({ pathname: '/programs/[programId]/sessions/[sessionId]', params: { programId: program.id, sessionId: session.id } });
  };

  return (
    <>
      {isCurrent ? null : (
        <>
          <SectionHeader title={`Week ${week}`} subtitle={`${program.mesocycles[plan.mesocycle].name}${readOnly ? ', already past' : ''}`} />
          <Button label={`Back to week ${program.currentWeek}`} variant="secondary" onPress={onBackToCurrent} />
        </>
      )}
      {/* Al pasar de una semana a otra, `review` es todavía el de la anterior hasta que llega el nuevo. */}
      {review?.week === week ? (
        <WeekChanges review={review} effort={effortText(plan)} isCurrent={isCurrent} onSelect={readOnly ? undefined : setAdjusting} onOpenSession={openSession} />
      ) : failed ? (
        <UnavailableState icon="info" title="Could not load this week" message="Check your connection and try again." action={<Button label="Try again" onPress={reload} />} />
      ) : null}
      {isCurrent && program.phase !== 'finished' ? <HevyWeekNotes hevy={hevy} /> : null}
      {adjusting && review ? (
        <AdjustExercise
          programId={program.id}
          week={review.week}
          stepKg={review.stepKg}
          exercise={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => Promise.all([reload(), onChanged()])}
          onEditWeeks={() => {
            setAdjusting(null);
            router.push({ pathname: '/programs/[programId]/exercise', params: { programId: program.id, routineId: adjusting.routineId, position: adjusting.position } });
          }}
        />
      ) : null}
    </>
  );
}
