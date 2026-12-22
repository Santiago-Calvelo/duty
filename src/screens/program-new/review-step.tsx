import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { previewProgram, type NewProgram } from '@/api/programs';
import { WeekBars } from '@/components/charts/week-bars';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { formatShortDate } from '@/domain/format';
import { describeProgression, type PlannedBlock } from '@/domain/planner';
import { mondayOf, weekRange } from '@/domain/program';
import { spacing } from '@/theme';

import { BlockCard, type BlockDraft } from './block-card';

export type Start = 'this' | 'next';
const STARTS = [
  { value: 'this', label: 'This week' },
  { value: 'next', label: 'Next week' },
] as const;

export const PLAN_CHANGED = 'One of the routines has no exercises, or changed in Hevy. Wait for the sync to finish and try again.';

export interface ReviewStepProps {
  title: string;
  drafts: BlockDraft[];
  /** Lo mismo que `drafts`, ya validado; `null` si le falta un número. */
  blocks: (PlannedBlock | null)[];
  onDrafts: (drafts: BlockDraft[]) => void;
  /** `null` mientras haya un número por completar. */
  body: NewProgram | null;
  name: string;
  placeholder: string;
  onName: (name: string) => void;
  start: Start;
  onStart: (start: Start) => void;
}

type Weeks = Awaited<ReturnType<typeof previewProgram>>;

/** Paso 3: qué hace cada bloque y por qué. Se toca uno solo para cambiarlo. */
export function ReviewStep({ title, drafts, blocks, onDrafts, body, name, placeholder, onName, start, onStart }: ReviewStepProps) {
  const [open, setOpen] = useState<number | null>(null);
  const [weeks, setWeeks] = useState<Weeks | null>(null);
  const [error, setError] = useState<string | null>(null);

  // El nombre y el inicio no cambian los sets: no hace falta pedirlos otra vez.
  const plan = body && JSON.stringify({ ...body, name: 'x', objective: '' });
  useEffect(() => {
    if (!plan) return;
    let stale = false;
    const timer = setTimeout(() => {
      previewProgram(JSON.parse(plan)).then(
        (w) => {
          if (stale) return;
          setWeeks(w);
          setError(null);
        },
        (err) => stale || setError(err instanceof ApiError && err.status === 409 ? PLAN_CHANGED : 'Could not calculate the sets of each week. Check your connection.'),
      );
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [plan]);

  const update = (key: number, change: Partial<BlockDraft>) => onDrafts(drafts.map((d) => (d.key === key ? { ...d, ...change, why: '' } : d)));
  const add = () => {
    const key = Math.max(...drafts.map((d) => d.key)) + 1;
    onDrafts([...drafts, { ...drafts[drafts.length - 1], key, name: '', why: '' }]);
    setOpen(key);
  };
  const sets = weeks?.map((w) => w.plannedSets) ?? [];
  const range = sets.length > 1 ? `${Math.min(...sets)} to ${Math.max(...sets)} planned sets a week` : `${sets[0]} planned sets`;
  const hasDeload = weeks?.some((w) => w.deload) ?? false;
  const starts = blocks.map((_, i) => blocks.slice(0, i).reduce((n, b) => n + (b?.weeks ?? 0), 1));

  return (
    <>
      <Surface style={styles.card}>
        <SectionHeader title={title} subtitle={!weeks ? 'Calculating the sets of each week…' : `${range}.${hasDeload && sets.length > 1 ? ' Outlined weeks are deloads.' : ''}`} />
        {weeks && weeks.length > 1 ? <WeekBars weeks={weeks.map((w) => ({ ...w, index: w.week }))} /> : null}
        {error ? (
          <AppText variant="secondary" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </Surface>

      <Surface>
        <View style={styles.heading}>
          <SectionHeader title={drafts.length > 1 ? 'Mesocycles' : 'Progression'} subtitle="Tap to change the numbers" />
        </View>
        {drafts.map((d, i) => {
          const block = blocks[i];
          const isOpen = open === d.key;
          return (
            <View key={d.key}>
              <ListRow
                appearance="plain"
                title={d.name || `Mesocycle ${i + 1}`}
                lines={block ? [`${weekRange(starts[i], block.weeks)}, ${describeProgression(block.progression, block.weeks)}`, d.why] : ['Some numbers are missing']}
                end={isOpen ? 'chevronDown' : 'chevronRight'}
                expanded={isOpen}
                accessibilityHint="Changes its numbers"
                onPress={() => setOpen(isOpen ? null : d.key)}
              />
              {isOpen ? <BlockCard block={d} placeholder={`Mesocycle ${i + 1}`} onChange={(change) => update(d.key, change)} onRemove={drafts.length > 1 ? () => onDrafts(drafts.filter((x) => x.key !== d.key)) : undefined} /> : null}
            </View>
          );
        })}
        {drafts.length > 1 && drafts.length < 13 ? <Button label="Add mesocycle" variant="secondary" onPress={add} style={styles.add} /> : null}
      </Surface>

      <TextField label="Name" value={name} onChangeText={onName} maxLength={80} placeholder={placeholder} />
      <View style={styles.field}>
        <AppText variant="secondary" color="textMuted">
          Start
        </AppText>
        <SegmentedControl
          options={STARTS}
          value={start}
          onChange={onStart}
          accessibilityLabel="Start"
        />
      </View>
      <AppText variant="secondary" color="textMuted">
        {`Starts on Monday, ${formatShortDate(`${mondayOf(new Date(), start === 'this' ? 0 : 1)}T00:00`)}. Nothing changes in Hevy until you send a week.`}
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.sm }, add: { marginTop: spacing.sm }, heading: { paddingBottom: spacing.sm }, field: { gap: spacing.xxs } });
