import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppHeader } from '@/components/ui/app-header';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { MockDataNotice } from '@/components/ui/mock-data-notice';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { mesocycleLabel } from '@/domain/format';
import type { Program, ProgramSection } from '@/domain/types';

import { OverviewSection } from './overview-section';
import { SessionsSection } from './sessions-section';
import { WeeksSection } from './weeks-section';

const SECTIONS: readonly SegmentOption<ProgramSection>[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'sessions', label: 'Sessions' },
];

const isSection = (v: string | undefined): v is ProgramSection => SECTIONS.some((s) => s.value === v);

export interface ProgramDetailScreenProps {
  program: Program | undefined;
  /** Sección inicial desde la URL (`?section=sesiones`). */
  initialSection?: string;
}

export function ProgramDetailScreen({ program, initialSection }: ProgramDetailScreenProps) {
  const router = useRouter();
  const [section, setSection] = useState<ProgramSection>(isSection(initialSection) ? initialSection : 'overview');

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!program) {
    return (
      <Screen includeBottomInset>
        <UnavailableState
          icon="info"
          title="Program not found"
          message="The program you are trying to open does not exist or is no longer available."
          action={<Button label="Back" onPress={goBack} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      includeBottomInset
      header={
        <AppHeader
          variant="detail"
          title={program.name}
          subtitle={`${mesocycleLabel(program.mesocycleNumber)} · Week ${program.currentWeek} of ${program.weeks.length}`}
          onBack={goBack}
        />
      }
    >
      <SegmentedControl options={SECTIONS} value={section} onChange={setSection} accessibilityLabel="Program section" />
      <FadeIn transitionKey={section}>
        {section === 'overview' ? <OverviewSection program={program} /> : null}
        {section === 'weeks' ? <WeeksSection program={program} /> : null}
        {section === 'sessions' ? <SessionsSection program={program} /> : null}
      </FadeIn>
      <MockDataNotice />
    </Screen>
  );
}
