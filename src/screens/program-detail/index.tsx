import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { getProgram } from '@/api/programs';
import { AppHeader } from '@/components/ui/app-header';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatShortDate } from '@/domain/format';
import { programContext, toProgram } from '@/domain/program';
import type { ProgramSection } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';

import { OverviewSection } from './overview-section';
import { SessionsSection } from './sessions-section';
import { WeeksSection } from './weeks-section';

const SECTIONS: readonly SegmentOption<ProgramSection>[] = [
  { value: 'overview', label: 'This week' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'sessions', label: 'Sessions' },
];

const isSection = (v: string | undefined): v is ProgramSection => SECTIONS.some((s) => s.value === v);

export interface ProgramDetailScreenProps {
  programId: string;
  /** Sección inicial desde la URL (`?section=sessions`). */
  initialSection?: string;
}

export function ProgramDetailScreen({ programId, initialSection }: ProgramDetailScreenProps) {
  const router = useRouter();
  const [section, setSection] = useState<ProgramSection>(isSection(initialSection) ? initialSection : 'overview');
  const [week, setWeek] = useState<number | null>(null);
  const { data: program, failed, reload } = useApiData(useCallback(() => getProgram(programId).then((p) => toProgram(p, new Date())), [programId]));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/programs'));

  if (!program) {
    return (
      <Screen includeBottomInset header={<AppHeader variant="detail" title="Program" onBack={goBack} />}>
        {failed ? (
          <UnavailableState
            icon="info"
            title="Could not open the program"
            message="It may have been deleted, or the server could not be reached."
            action={<Button label="Try again" onPress={reload} />}
          />
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen includeBottomInset header={<AppHeader variant="detail" title={program.name} subtitle={programContext(program, new Date(), formatShortDate)} onBack={goBack} />}>
      <SegmentedControl options={SECTIONS} value={section} onChange={setSection} accessibilityLabel="Program section" />
      <FadeIn transitionKey={section}>
        {section === 'overview' ? <OverviewSection program={program} onChanged={reload} onDeleted={goBack} onSeeWeeks={() => setSection('weeks')} /> : null}
        {section === 'weeks' ? (
          <WeeksSection
            program={program}
            onOpenWeek={(w) => {
              setWeek(w);
              setSection('sessions');
            }}
          />
        ) : null}
        {section === 'sessions' ? <SessionsSection program={program} week={week ?? program.currentWeek} onWeekChange={setWeek} /> : null}
      </FadeIn>
    </Screen>
  );
}
