import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { ApiError, UnauthorizedError } from '@/api/client';
import { createProgram, type CycleProgression, type NewProgram } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icons/icon';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Sheet } from '@/components/ui/sheet';
import { formatShortDate } from '@/domain/format';
import { planProgram, resetEdits, resizeProgram, splitEdits, toMesocycles, plate, toPlanEdits, isOnlyThatWeek, spreadEdits, weekPlaces, weekWarning, type DraftEdit, type Goal, type ProgramDraft } from '@/domain/planner';
import { mondayOf, weekRange } from '@/domain/program';
import { sameTargets } from '@/domain/week-kinds';
import { useHevyData } from '@/screens/hevy/use-hevy-data';
import { spacing, useTheme } from '@/theme';

import { BlockPanel } from './block-panel';
import { DaysPanel, type WeekPlan } from './days-panel';
import { EditSheet } from './edit-sheet';
import { GOALS, GoalStep, type Start } from './goal-step';
import { LevelsStep, type Level } from './levels-step';
import { StartWeek } from './start-week';
import { TagsPanel, type Tags } from './tags-panel';
import { PLAN_CHANGED, usePreview } from './use-preview';
import { WeeksStep, type PreviewExercise } from './weeks-step';

const TITLES = ['New program', 'Your program', 'Every week'];

/** Lo que se abre encima del paso 2: los días, los ejercicios complementarios, o un mesociclo con sus reglas mientras se editan. */
type Panel = { type: 'days' } | { type: 'tags' } | { type: 'block'; block: number; own: CycleProgression | null };

/** Crear un programa en tres pasos: objetivo y rutinas, los tres niveles, y todas las semanas antes de guardar. */
export function NewProgramScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const hevy = useHevyData();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level>('micro');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [goal, setGoal] = useState<Goal>('muscle');
  const [draft, setDraft] = useState<ProgramDraft>(() => planProgram('muscle'));
  const [week, setWeek] = useState<WeekPlan>({ picked: [], days: {}, edited: false });
  const [tags, setTags] = useState<Tags>({});
  const [edits, setEdits] = useState<DraftEdit[]>([]);
  // Un cambio de reglas que borraría semanas editadas espera la confirmación.
  const [pending, setPending] = useState<{ lostWeeks: number[]; apply: () => void } | null>(null);
  const [editing, setEditing] = useState<{ exercise: PreviewExercise; index: number } | null>(null);
  const [name, setName] = useState('');
  const [start, setStart] = useState<Start>('this');
  // Semana del plan que cae en la semana elegida para empezar: las anteriores se dan por hechas.
  const [first, setFirst] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goBack = () => {
    if (panel) setPanel(null);
    else if (step) setStep(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace('/programs');
  };
  // El botón atrás de Android vuelve un paso; en el primero, sale.
  useEffect(() => {
    if (!step) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panel) setPanel(null);
      else setStep(step - 1);
      return true;
    });
    return () => back.remove();
  }, [step, panel]);

  const change = (next: ProgramDraft, done?: () => void) => {
    const { kept, lostWeeks } = splitEdits(draft, next, edits);
    const apply = () => {
      setDraft(next);
      setEdits(kept);
      setPending(null);
      done?.();
    };
    if (lostWeeks.length) setPending({ lostWeeks, apply });
    else apply();
  };

  const label = GOALS.find((g) => g.value === goal)!.label;
  const placeholder = `${label} program`;
  const withoutDays = week.picked.filter((r) => !week.days[r.id]?.length);
  const startOffset = start === 'this' ? 0 : 1;
  const opening = weekPlaces(draft).filter((p) => p.block === 0);
  const firstWeek = Math.min(first, opening.length);
  const startDate = mondayOf(new Date(), startOffset - (firstWeek - 1));
  const body: NewProgram | null =
    week.picked.length && !withoutDays.length
      ? {
          name: name.trim() || placeholder,
          objective: label,
          startDate,
          mesocycles: toMesocycles(draft),
          routines: week.picked.map((r) => ({ routineId: r.id, days: week.days[r.id], accessories: tags[r.id] })),
          edits: toPlanEdits(draft, edits).filter((e) => week.picked.some((r) => r.id === e.routineId)),
        }
      : null;
  const { preview, stale, error: previewError } = usePreview(step ? body : null);
  const hasEdits = edits.length > 0 && preview?.exercises.some((e) => e.plannedTargets?.some((planned, i) => !sameTargets(planned, e.targets[i])));

  const save = async () => {
    if (!body) return;
    setSaving(true);
    setError(null);
    try {
      const { id } = await createProgram(body);
      router.replace({ pathname: '/programs/[programId]', params: { programId: id } });
    } catch (err) {
      if (err instanceof UnauthorizedError) return signOut();
      setError(err instanceof ApiError && err.status === 409 ? PLAN_CHANGED : 'Could not create the program. Check your connection and try again.');
      setSaving(false);
    }
  };

  const blocks = toMesocycles(draft);
  const saveBlock = ({ block, own }: Extract<Panel, { type: 'block' }>) => change({ ...draft, own: draft.own.map((o, i) => (i === block ? own : o)) }, () => setPanel(null));
  const header = !panel
    ? { title: TITLES[step], subtitle: `Step ${step + 1} of 3` }
    : panel.type === 'days'
      ? { title: 'Training days', subtitle: 'The same every week' }
      : panel.type === 'tags'
        ? { title: 'Exercises', subtitle: 'Main or accessory' }
      : { title: blocks[panel.block].name, subtitle: weekRange(blocks.slice(0, panel.block).reduce((n, b) => n + b.weeks, 1), blocks[panel.block].weeks) };

  const problem = error ?? (step ? previewError : null);
  const missingDay = withoutDays.length ? `Choose a day for ${withoutDays.map((r) => r.title).join(', ')}.` : null;
  const note = problem ?? (step && (!panel || panel.type !== 'block') ? missingDay : null) ?? (step === 2 ? `${firstWeek === 1 ? 'Starts on' : `Week ${firstWeek} is the week of`} Monday, ${formatShortDate(`${mondayOf(new Date(), startOffset)}T00:00`)}. Nothing changes in Hevy until you send a week.` : null);
  const action = panel ? (
    <Button key="panel" label={panel.type === 'block' ? 'Save' : 'Done'} onPress={() => (panel.type === 'block' ? saveBlock(panel) : setPanel(null))} />
  ) : step === 0 ? (
    <Button key={0} label="Build my program" disabled={!week.picked.length} onPress={() => setStep(1)} />
  ) : step === 1 ? (
    <Button key={1} label="See every week" disabled={!body} onPress={() => setStep(2)} />
  ) : (
    <Button key={2} label="Create program" loading={saving} disabled={!body || !preview || stale} onPress={save} />
  );

  const place = editing && weekPlaces(draft)[editing.index];
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: step === 0 }} />
      <Screen
        key={panel ? panel.type : step}
        includeBottomInset
        header={<AppHeader variant="detail" {...header} onBack={goBack} />}
        footer={
          <>
            {note ? (
              <AppText variant="secondary" color={problem ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
                {note}
              </AppText>
            ) : null}
            {action}
          </>
        }
      >
        {panel?.type === 'days' ? <DaysPanel week={week} onChange={setWeek} /> : null}
        {panel?.type === 'tags' && preview ? <TagsPanel routines={week.picked} preview={preview} tags={tags} onTags={setTags} accessories={draft.accessories ?? 'same'} onAccessories={(accessories) => setDraft({ ...draft, accessories })} /> : null}
        {panel?.type === 'block' ? <BlockPanel general={draft.general} own={panel.own} onChange={(own) => setPanel({ ...panel, own })} /> : null}
        {!panel && step === 0 ? (
          <GoalStep
            goal={goal}
            onGoal={(next) => next !== goal && change({ ...planProgram(next, draft.own.length), accessories: draft.accessories }, () => setGoal(next))}
            hevy={hevy}
            week={week}
            onWeek={setWeek}
            name={name}
            placeholder={placeholder}
            onName={setName}
            start={start}
            onStart={setStart}
          />
        ) : null}
        {!panel && step === 1 ? (
          <>
            {hasEdits ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Icon name="info" size={22} color={colors.warning} />
                <View style={{ flex: 1, gap: spacing.xs }}>
                  <SectionHeader title="Your edits are kept" subtitle="If you change something here, the other weeks are calculated again." />
                  <Button label="Discard my edits" variant="secondary" onPress={() => setEdits([])} />
                </View>
              </View>
            ) : null}
            <LevelsStep
              level={level}
              onLevel={setLevel}
              draft={draft}
              onGeneral={(general) => change({ ...draft, general })}
              onMesocycles={(count) => change(resizeProgram(goal, draft, count))}
              week={week}
              onOpenDays={() => setPanel({ type: 'days' })}
              tags={tags}
              onOpenTags={() => setPanel({ type: 'tags' })}
              onOpenBlock={(block) => setPanel({ type: 'block', block, own: draft.own[block] })}
              preview={preview}
            />
          </>
        ) : null}
        {!panel && step === 2 && opening.length > 1 ? <StartWeek places={opening} value={firstWeek} onChange={setFirst} /> : null}
        {!panel && step === 2 ? (
          // Si el plan calculado es de otra cantidad de semanas, tocar una cambiaría otra.
          preview && preview.weeks.length === weekPlaces(draft).length ? (
            <WeeksStep preview={preview} week={week} onEdit={(exercise, index) => setEditing({ exercise, index })} edits={edits} onEdits={setEdits} />
          ) : previewError ? null : (
            <AppText color="textMuted" accessibilityLiveRegion="polite">
              Calculating every week…
            </AppText>
          )
        ) : null}
      </Screen>
      {editing && place ? (
        <EditSheet
          title={editing.exercise.title}
          week={editing.index + 1}
          now={editing.exercise.weeks[editing.index]}
          warn={(next) => weekWarning(editing.exercise.weeks, weekPlaces(draft), editing.index, next, (editing.exercise.planned ?? editing.exercise.weeks)[editing.index], editing.exercise.type)}
          planned={(editing.exercise.planned ?? editing.exercise.weeks)[editing.index]}
          edited={editing.exercise.plannedTargets != null && !sameTargets(editing.exercise.targets[editing.index], editing.exercise.plannedTargets[editing.index])}
          stepKg={plate(blocks[place.block].progression.stepKg)}
          canSpread={edits.some((e) => isOnlyThatWeek(e, { routineId: editing.exercise.routineId, position: editing.exercise.position, place }))}
          onSave={(values) => {
            const target = { routineId: editing.exercise.routineId, position: editing.exercise.position, place };
            const before = values.onward ? spreadEdits(edits, target) : edits;
            // Solo `onward`: no cambió ningún número, alcanza con extender lo ya guardado.
            setEdits(Object.keys(values).length > 1 ? [...before, { ...target, ...values }] : before);
            setEditing(null);
          }}
          onReset={(onward) => {
            setEdits(resetEdits(draft, edits, { routineId: editing.exercise.routineId, position: editing.exercise.position, place, onward }));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {pending ? (
        <Sheet onClose={() => setPending(null)}>
          <SectionHeader title={pending.lostWeeks.length > 1 ? `Weeks ${pending.lostWeeks.join(', ')} go away` : `Week ${pending.lostWeeks[0]} goes away`} subtitle="You edited it by hand. This change removes the week and what you wrote there." />
          <Button label="Remove it" onPress={pending.apply} />
          <Button label="Keep it" variant="secondary" onPress={() => setPending(null)} />
        </Sheet>
      ) : null}
    </>
  );
}
