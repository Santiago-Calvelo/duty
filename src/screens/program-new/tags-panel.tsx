import { View } from 'react-native';

import type { RoutineSummary } from '@/api/hevy';
import type { ProgramPreview } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { lowestReps, prescription } from '@/domain/program';
import { borderWidth, createStyles, spacing } from '@/theme';

type Accessories = 'same' | 'reps';
/** Posiciones de los complementarios de cada rutina que el usuario tocó; las otras siguen la propuesta de DUTY. */
export type Tags = Record<string, number[]>;
type Exercise = Pick<ProgramPreview['exercises'][number], 'routineId' | 'position' | 'accessory'>;

const isAccessory = (e: Exercise, tags: Tags) => tags[e.routineId]?.includes(e.position) ?? e.accessory;

/** `5 main, 3 accessory. Load weeks only push the main ones.` */
export function tagsText({ exercises }: ProgramPreview, tags: Tags, accessories: Accessories): string {
  const counted = exercises.filter((e) => lowestReps(e.routine) != null);
  const count = counted.filter((e) => isAccessory(e, tags)).length;
  return `${counted.length - count} main, ${count} accessory. ${accessories === 'reps' ? 'In load weeks, accessories only add reps.' : 'Load weeks only push the main ones.'}`;
}

const TAGS = [
  { value: 'main', label: 'Main' },
  { value: 'accessory', label: 'Accessory' },
] as const;
const LOADS = [
  { value: 'same', label: 'Stay the same' },
  { value: 'reps', label: 'Only reps go up' },
] as const;

export interface TagsPanelProps {
  routines: RoutineSummary[];
  preview: ProgramPreview;
  tags: Tags;
  onTags: (tags: Tags) => void;
  accessories: Accessories;
  onAccessories: (accessories: Accessories) => void;
}

/** Qué ejercicios empuja la semana de carga y qué hacen los demás. */
export function TagsPanel({ routines, preview, tags, onTags, accessories, onAccessories }: TagsPanelProps) {
  const styles = useStyles();
  return (
    <>
      {routines.map((r) => {
        const own = preview.exercises.filter((e) => e.routineId === r.id);
        const change = (position: number, accessory: boolean) => onTags({ ...tags, [r.id]: own.filter((e) => (e.position === position ? accessory : isAccessory(e, tags))).map((e) => e.position) });
        return (
          <Surface key={r.id}>
            <SectionHeader title={r.title} />
            {own.map((e) => {
              const byReps = lowestReps(e.routine) != null;
              return (
                <View key={e.position} style={styles.row}>
                  <View style={styles.texts}>
                    <AppText variant="bodyStrong">{e.title}</AppText>
                    <AppText variant="secondary" color="textMuted">
                      {byReps ? prescription({ ...e.routine, kg: null }) : 'No reps to add: only deload weeks change it.'}
                    </AppText>
                  </View>
                  {byReps ? (
                    <View style={styles.tags}>
                      <SegmentedControl options={TAGS} value={isAccessory(e, tags) ? 'accessory' : 'main'} onChange={(tag) => change(e.position, tag === 'accessory')} accessibilityLabel={`${e.title}, ${r.title}`} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Surface>
        );
      })}
      <Surface padded={false} style={styles.card}>
        <AppText variant="label" color="textMuted">
          Accessories in a load week
        </AppText>
        <SegmentedControl options={LOADS} value={accessories} onChange={onAccessories} accessibilityLabel="Accessories in a load week" />
        <AppText variant="secondary" color="textMuted">
          {`${accessories === 'reps' ? 'They keep the weight and sets of a normal week and add a rep each load week.' : 'They keep the weight, reps and sets of a normal week.'} Deload weeks apply to every exercise.`}
        </AppText>
      </Surface>
    </>
  );
}

const useStyles = createStyles((t) => ({
  card: { padding: spacing.sm, gap: spacing.sm },
  // En pantallas angostas la etiqueta pasa abajo del nombre.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  texts: { flexGrow: 1, flexShrink: 1, flexBasis: 110 },
  tags: { width: 196 },
}));
