import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { ApiError, UnauthorizedError } from '@/api/client';
import { createProgram, type NewProgram } from '@/api/programs';
import { useAuth } from '@/auth/auth-context';
import { AppHeader } from '@/components/ui/app-header';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { LENGTHS, planMacrocycle, planMesocycle, planMicrocycle, type PlannedBlock } from '@/domain/planner';
import { mondayOf } from '@/domain/program';
import { useHevyData } from '@/screens/hevy/use-hevy-data';

import { toBlock, toDraft, type BlockDraft } from './block-card';
import { PLAN_CHANGED, ReviewStep, type Start } from './review-step';
import { EFFORTS, GOALS, ScopeStep, type Scope } from './scope-step';
import { WeekStep, type WeekPlan } from './week-step';

const TITLES = ['New plan', 'Your week', 'Review your plan'];

function planOf({ level, goal, effort, weeks }: Scope): PlannedBlock[] {
  return level === 'micro' ? planMicrocycle(effort) : level === 'meso' ? planMesocycle(goal, weeks.meso) : planMacrocycle(goal, weeks.macro);
}

/** Crear un plan en tres pasos: qué se planifica, con qué rutinas y revisar lo que armó Duty. */
export function NewProgramScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const hevy = useHevyData();
  const [step, setStep] = useState(0);
  const [scope, setScope] = useState<Scope>({ level: 'meso', goal: 'muscle', effort: 'normal', weeks: { meso: LENGTHS.meso.initial, macro: LENGTHS.macro.initial } });
  const [drafts, setDrafts] = useState<BlockDraft[]>(() => planOf(scope).map(toDraft));
  const [week, setWeek] = useState<WeekPlan>({ picked: [], days: {}, edited: false });
  const [name, setName] = useState('');
  const [start, setStart] = useState<Start>('this');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // El botón atrás de Android vuelve un paso; en el primero, sale.
  useEffect(() => {
    if (!step) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step - 1);
      return true;
    });
    return () => back.remove();
  }, [step]);

  const changeScope = (next: Scope) => {
    setScope(next);
    setDrafts(planOf(next).map(toDraft));
  };

  const goal = GOALS.find((g) => g.value === scope.goal)!.label;
  const effort = EFFORTS.find((e) => e.value === scope.effort)!.label;
  const micro = scope.level === 'micro';
  const placeholder = micro ? `${effort} week` : `${goal} ${scope.level === 'meso' ? 'mesocycle' : 'macrocycle'}`;
  const blocks = drafts.map((d, i) => toBlock(d, `Mesocycle ${i + 1}`));
  const total = blocks.reduce((n, b) => n + (b?.weeks ?? 0), 0);
  const withoutDays = week.picked.filter((r) => !week.days[r.id]?.length);
  const complete = blocks.every((b) => b != null);
  const body: NewProgram | null = complete
    ? {
        name: name.trim() || placeholder,
        objective: micro ? '' : goal,
        startDate: mondayOf(new Date(), start === 'this' ? 0 : 1),
        mesocycles: blocks.map(({ why: _, ...m }) => m),
        routines: week.picked.map((r) => ({ routineId: r.id, days: week.days[r.id] ?? [] })),
      }
    : null;

  const save = async () => {
    if (!body) return;
    setSaving(true);
    setError(null);
    try {
      const { id } = await createProgram(body);
      router.replace({ pathname: '/programs/[programId]', params: { programId: id } });
    } catch (err) {
      if (err instanceof UnauthorizedError) return signOut();
      setError(err instanceof ApiError && err.status === 409 ? PLAN_CHANGED : 'Could not create the plan. Check your connection and try again.');
      setSaving(false);
    }
  };

  const goBack = () => (step ? setStep(step - 1) : router.canGoBack() ? router.back() : router.replace('/programs'));
  const note = step === 1 && withoutDays.length ? `Choose a day for ${withoutDays.map((r) => r.title).join(', ')}, or remove it.` : step === 2 ? (error ?? (complete ? null : 'Complete the numbers of every mesocycle (1 to 8 weeks each).')) : null;
  const action = [
    <Button key={0} label="Choose routines" onPress={() => setStep(1)} />,
    <Button key={1} label="Review plan" disabled={!week.picked.length || withoutDays.length > 0} onPress={() => setStep(2)} />,
    <Button key={2} label="Create plan" loading={saving} disabled={!body} onPress={save} />,
  ][step];

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: step === 0 }} />
      <Screen
        key={step}
        includeBottomInset
        header={<AppHeader variant="detail" title={TITLES[step]} subtitle={`Step ${step + 1} of 3`} onBack={goBack} />}
        footer={
          <>
            {note ? (
              <AppText variant="secondary" color={error ? 'error' : 'textMuted'} accessibilityLiveRegion="polite">
                {note}
              </AppText>
            ) : null}
            {action}
          </>
        }
      >
        {step === 0 ? <ScopeStep scope={scope} blocks={planOf(scope)} onChange={changeScope} /> : null}
        {step === 1 ? <WeekStep hevy={hevy} week={week} onChange={setWeek} /> : null}
        {step === 2 ? (
          <ReviewStep
            title={micro ? `One ${effort.toLowerCase()} week` : `${total} weeks for ${goal.toLowerCase()}`}
            drafts={drafts}
            blocks={blocks}
            onDrafts={setDrafts}
            body={body}
            name={name}
            placeholder={placeholder}
            onName={setName}
            start={start}
            onStart={setStart}
          />
        ) : null}
      </Screen>
    </>
  );
}
