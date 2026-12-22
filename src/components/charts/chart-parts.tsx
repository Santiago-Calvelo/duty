import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { SurfaceFill } from '@/components/ui/surface-fill';
import { borderWidth, radius, spacing, useTheme } from '@/theme';

/** Márgenes internos del área de trazado (el eje Y vive en el margen izquierdo). */
export interface ChartInset {
  left: number;
  right: number;
}

/** Mide el ancho disponible; con un ancho inicial razonable para el primer render. */
export function useChartWidth(initial = 320): [number, (e: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(initial);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setWidth((prev) => (prev === w || w <= 0 ? prev : w));
  }, []);
  return [width, onLayout];
}

export interface ChartColumnsProps {
  count: number;
  /** Alto total de la zona táctil (trazado + etiquetas). */
  height: number;
  inset: ChartInset;
  selectedIndex: number;
  onSelect: (index: number) => void;
  accessibilityLabelFor: (index: number) => string;
  /** Etiquetas del pie de cada columna. */
  renderFooter: (index: number, selected: boolean) => ReactNode;
}

/**
 * Una columna pulsable por semana, de alto completo: área táctil amplia, foco de teclado
 * y etiqueta accesible por dato. La selección se indica con relleno tonal y peso tipográfico.
 */
export function ChartColumns({ count, height, inset, selectedIndex, onSelect, accessibilityLabelFor, renderFooter }: ChartColumnsProps) {
  const { edge } = useTheme();
  return (
    <View style={[styles.columns, { height, paddingLeft: inset.left, paddingRight: inset.right }]}>
      {Array.from({ length: count }, (_, i) => {
        const selected = i === selectedIndex;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabelFor(i)}
            accessibilityState={{ selected }}
            onPress={() => onSelect(i)}
            style={({ pressed }) => [styles.column, (selected || pressed) && [styles.columnActive, edge('well')]]}
          >
            {({ pressed }) => (
              <>
                {selected || pressed ? <SurfaceFill tone="well" /> : null}
                <View style={styles.footer}>{renderFooter(i, selected)}</View>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export interface ChartReadoutProps {
  title: string;
  /** Texto de la serie planificada. */
  planned: string;
  /** Texto de la serie ejecutada o, sin ella, el RIR planificado. */
  actual: string | null;
  delta: { text: string; direction: 'up' | 'down' | 'flat'; reference: string } | null;
}

/** Lectura del dato seleccionado en dos líneas. Región viva: se anuncia al cambiar la selección. */
export function ChartReadout({ title, planned, actual, delta }: ChartReadoutProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.readout} accessibilityLiveRegion="polite">
      <View style={styles.readoutTop}>
        <AppText variant="bodyStrong" style={styles.readoutTitle}>
          {title}
        </AppText>
        {delta ? (
          <View style={styles.delta}>
            <Icon
              name={delta.direction === 'up' ? 'arrowUp' : delta.direction === 'down' ? 'arrowDown' : 'minus'}
              size={14}
              color={colors.primary}
            />
            <AppText variant="secondaryStrong" color="primary">
              {delta.text}
            </AppText>
            <AppText variant="secondary" color="textMuted">
              {delta.reference}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="secondary" color="textMuted">
        <AppText variant="secondaryStrong" color="highlight">
          {planned}
        </AppText>
        {actual ? `  ·  ${actual}` : ''}
      </AppText>
    </View>
  );
}

/** Leyenda: solo se muestra cuando hay una serie ejecutada, para distinguirla de la planificada. */
export function ChartLegend({ children }: { children: ReactNode }) {
  return <View style={styles.legend}>{children}</View>;
}

export function LegendItem({ label, swatch }: { label: string; swatch: ReactNode }) {
  return (
    <View style={styles.legendItem}>
      {swatch}
      <AppText variant="secondary" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  column: { flex: 1, borderRadius: radius.sm, justifyContent: 'flex-end', borderWidth: borderWidth.hairline, borderColor: 'transparent', overflow: 'hidden' },
  columnActive: {},
  footer: { alignItems: 'center', paddingBottom: spacing.xxs },
  readout: { gap: 2, marginBottom: spacing.sm },
  readoutTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  readoutTitle: { flexShrink: 1 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
