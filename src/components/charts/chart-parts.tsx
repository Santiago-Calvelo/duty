import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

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
                {selected || pressed ? (
                  <View style={styles.fill}>
                    <SurfaceFill tone="well" />
                  </View>
                ) : null}
                <View style={styles.footer}>{renderFooter(i, selected)}</View>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  column: { flex: 1, borderRadius: radius.sm, justifyContent: 'flex-end', borderWidth: borderWidth.hairline, borderColor: 'transparent' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.sm, overflow: 'hidden' },
  columnActive: {},
  // Puede ser más ancho que su columna: con muchas semanas, un número de dos cifras no entra en ella.
  footer: { alignSelf: 'center', alignItems: 'center', minWidth: 28, paddingBottom: spacing.xxs },
});
