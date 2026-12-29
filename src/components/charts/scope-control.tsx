import type { Analysis } from '@/api/programs';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { hasMains } from '@/domain/progress';

export type ScopeTab = 'all' | 'main' | 'exercise';

/** Qué ejercicios entran en el gráfico. Sin complementarios, «Main lifts» sería lo mismo que «All» y no se ofrece. */
export function ScopeControl({ analysis, value, onChange, byExercise = false }: { analysis: Analysis; value: ScopeTab; onChange: (v: ScopeTab) => void; byExercise?: boolean }) {
  const options = [
    { value: 'all' as const, label: 'All' },
    ...(hasMains(analysis) ? [{ value: 'main' as const, label: 'Main lifts' }] : []),
    ...(byExercise ? [{ value: 'exercise' as const, label: 'Exercise' }] : []),
  ];
  return options.length > 1 ? <SegmentedControl options={options} value={value} onChange={onChange} accessibilityLabel="Exercises in the chart" /> : null;
}
