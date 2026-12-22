import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { getProgram } from '@/api/programs';
import { Icon } from '@/components/icons/icon';
import { SendWeekButton, useHevyWeek } from '@/components/program/hevy-week-card';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentOption } from '@/components/ui/segmented-control';
import { UnavailableState } from '@/components/ui/unavailable-state';
import { formatShortDate } from '@/domain/format';
import { programContext, toProgram } from '@/domain/program';
import type { Program, ProgramSection } from '@/domain/types';
import { useApiData } from '@/hooks/use-api-data';
import { spacing, useTheme } from '@/theme';

import { MacrocycleSection } from './macrocycle-section';
import { MesocycleSection } from './mesocycle-section';
import { PlanExtras } from './plan-extras';
import { WeekSection } from './week-section';

const SECTIONS: readonly SegmentOption<ProgramSection>[] = [
  { value: 'week', label: 'Week' },
  { value: 'mesocycle', label: 'Mesocycle' },
  { value: 'macrocycle', label: 'Macrocycle' },
];

/** Las vistas que tiene este programa: con un solo mesociclo no hay macrociclo; con una sola semana, solo la semana. */
const sectionsOf = (p: Program) => SECTIONS.slice(0, p.mesocycles.length > 1 ? 3 : p.weeks.length > 1 ? 2 : 1);

export interface ProgramDetailScreenProps {
  programId: string;
  /** Vista inicial desde la URL (`?section=macrocycle`). */
  initialSection?: string;
}

export function ProgramDetailScreen({ programId, initialSection }: ProgramDetailScreenProps) {
  const router = useRouter();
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
  return <ProgramViews program={program} initialSection={initialSection} onChanged={reload} onBack={goBack} />;
}

/** El mismo plan visto de cerca o de lejos: la semana, su mesociclo o el macrociclo entero. */
function ProgramViews({ program, initialSection, onChanged, onBack }: { program: Program; initialSection?: string; onChanged: () => Promise<unknown>; onBack: () => void }) {
  const { colors } = useTheme();
  const sections = sectionsOf(program);
  const widest = sections[sections.length - 1].value;
  const [section, setSection] = useState<ProgramSection>(sections.find((s) => s.value === initialSection)?.value ?? 'week');
  // `null`: la semana y el mesociclo actuales.
  const [week, setWeek] = useState<number | null>(null);
  const [block, setBlock] = useState<number | null>(null);
  const hevy = useHevyWeek(program, onChanged);

  const shownWeek = week ?? program.currentWeek;
  const sending = section === 'week' && shownWeek === program.currentWeek && program.phase !== 'finished';
  const openWeek = (w: number) => {
    setWeek(w === program.currentWeek ? null : w);
    setSection('week');
  };
  const openBlock = (b: number) => {
    setBlock(b === program.weeks[program.currentWeek - 1].mesocycle ? null : b);
    setSection('mesocycle');
  };
  // Tocar una pestaña vuelve siempre a lo actual.
  const changeSection = (s: ProgramSection) => {
    setWeek(null);
    setBlock(null);
    setSection(s);
  };

  return (
    <Screen
      includeBottomInset
      header={<AppHeader variant="detail" title={program.name} subtitle={programContext(program, new Date(), formatShortDate, section === 'macrocycle' ? 'program' : 'mesocycle')} onBack={onBack} />}
      footer={
        sending ? (
          hevy.canSend ? (
            <SendWeekButton hevy={hevy} week={program.currentWeek} />
          ) : hevy.pending.length ? undefined : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }} accessibilityLiveRegion="polite">
              <Icon name="checkCircle" size={20} color={colors.success} />
              <AppText variant="bodyStrong">{hevy.title}</AppText>
            </View>
          )
        ) : undefined
      }
    >
      {sections.length > 1 ? <SegmentedControl options={sections} value={section} onChange={changeSection} accessibilityLabel="Plan view" /> : null}
      {section === 'week' ? <WeekSection key={shownWeek} program={program} week={shownWeek} hevy={hevy} onChanged={onChanged} onBackToCurrent={() => setWeek(null)} /> : null}
      {section === 'mesocycle' ? <MesocycleSection program={program} block={block ?? program.weeks[program.currentWeek - 1].mesocycle} onOpenWeek={openWeek} onBackToCurrent={() => setBlock(null)} /> : null}
      {section === 'macrocycle' ? <MacrocycleSection program={program} onOpenBlock={openBlock} /> : null}
      {section === widest ? <PlanExtras program={program} onChanged={onChanged} onDeleted={onBack} /> : null}
    </Screen>
  );
}
