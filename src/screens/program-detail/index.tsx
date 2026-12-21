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
  { value: 'resumen', label: 'Resumen' },
  { value: 'semanas', label: 'Semanas' },
  { value: 'sesiones', label: 'Sesiones' },
];

const isSection = (v: string | undefined): v is ProgramSection => SECTIONS.some((s) => s.value === v);

export interface ProgramDetailScreenProps {
  program: Program | undefined;
  /** Sección inicial desde la URL (`?section=sesiones`). */
  initialSection?: string;
}

export function ProgramDetailScreen({ program, initialSection }: ProgramDetailScreenProps) {
  const router = useRouter();
  const [section, setSection] = useState<ProgramSection>(isSection(initialSection) ? initialSection : 'resumen');

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!program) {
    return (
      <Screen includeBottomInset>
        <UnavailableState
          icon="info"
          title="Programa no encontrado"
          message="El programa que intentas abrir no existe o ya no está disponible."
          action={<Button label="Volver" onPress={goBack} />}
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
          subtitle={`${mesocycleLabel(program.mesocycleNumber)} · Semana ${program.currentWeek} de ${program.weeks.length}`}
          onBack={goBack}
        />
      }
    >
      <SegmentedControl options={SECTIONS} value={section} onChange={setSection} accessibilityLabel="Sección del programa" />
      <FadeIn transitionKey={section}>
        {section === 'resumen' ? <OverviewSection program={program} /> : null}
        {section === 'semanas' ? <WeeksSection program={program} /> : null}
        {section === 'sesiones' ? <SessionsSection program={program} /> : null}
      </FadeIn>
      <MockDataNotice />
    </Screen>
  );
}
