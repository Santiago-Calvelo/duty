import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Analysis } from '@/api/programs';
import { Icon, type IconName } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { formatKg } from '@/domain/format';
import { weightUnit } from '@/domain/units';
import { createStyles, maxContentWidth, radius, spacing, useTheme } from '@/theme';

type Card = { icon: IconName; value: string; label: string };

function cardsOf({ workouts, sets, kg, records, lifts }: Analysis): Card[] {
  const ups = lifts.filter((l) => l.pct).sort((a, b) => b.pct! - a.pct!).slice(0, 3);
  return [
    { icon: 'dumbbell', value: String(workouts), label: `${workouts === 1 ? 'workout' : 'workouts'} completed, ${sets.toLocaleString('en-US')} sets` },
    ...(kg ? [{ icon: 'volume' as const, value: formatKg(kg), label: 'lifted in total' }] : []),
    ...(records.length ? [{ icon: 'trophy' as const, value: String(records.length), label: records.length === 1 ? 'record broken' : 'records broken' }] : []),
    ...ups.map((l) => ({ icon: 'arrowUp' as const, value: `+${l.pct}%`, label: `${l.title}, now ${l.kg} ${weightUnit()} estimated max` })),
  ];
}

/** El recorrido del programa en tarjetas que se deslizan. */
export function Recap({ analysis, subtitle, onClose }: { analysis: Analysis; subtitle: string; onClose: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const cards = cardsOf(analysis);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(0);

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top + spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <View>
          <AppText variant="screenTitle" accessibilityRole="header">
            Your recap
          </AppText>
          <AppText color="textMuted">{subtitle}</AppText>
        </View>
        <View style={styles.pager} onLayout={(e) => setSize(e.nativeEvent.layout)}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => size.width && setPage(Math.round(e.nativeEvent.contentOffset.x / size.width))}>
            {(size.width ? cards : []).map((card) => (
              <View key={card.label} style={[styles.page, { width: size.width, height: size.height }]}>
                <Surface style={styles.card} accessible accessibilityLabel={`${card.value} ${card.label}`}>
                  <Icon name={card.icon} size={48} color={colors.highlight} />
                  <AppText variant="metric">{card.value}</AppText>
                  <AppText color="textMuted" style={styles.center}>
                    {card.label}
                  </AppText>
                </Surface>
              </View>
            ))}
          </ScrollView>
        </View>
        <View style={styles.dots} accessible accessibilityLabel={`Card ${page + 1} of ${cards.length}`}>
          {cards.map((card, i) => (
            <View key={card.label} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
        <Button label="Close" variant="secondary" onPress={onClose} />
      </View>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', paddingHorizontal: spacing.lg, gap: spacing.md, backgroundColor: t.colors.background },
  pager: { flex: 1 },
  page: { justifyContent: 'center', paddingHorizontal: spacing.xxs },
  card: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  center: { textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: t.colors.border },
  dotOn: { backgroundColor: t.colors.primary },
}));
