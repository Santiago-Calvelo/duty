import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/icon';
import { borderWidth, createStyles, minTouchTarget, radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { SurfaceFill } from './surface-fill';

export interface ListRowProps {
  title: string;
  /** Una o más líneas bajo el título. */
  lines?: (string | null | undefined)[];
  icon?: IconName;
  /** Estado o valor, a la derecha. */
  trailing?: ReactNode;
  /** Icono del final: qué pasa al tocar. */
  end?: IconName;
  /** Elegida o actual. */
  selected?: boolean;
  /** `card`: fila suelta. `plain`: dentro de una tarjeta, separada por una línea. */
  appearance?: 'card' | 'plain';
  role?: 'button' | 'radio' | 'link';
  expanded?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress?: () => void;
}

/** Fila de lista: icono, título, detalle y estado. Con `onPress` se puede tocar; sin él, solo informa. */
export function ListRow({ title, lines = [], icon, trailing, end, selected = false, appearance = 'card', role = 'button', expanded, accessibilityLabel, accessibilityHint, onPress }: ListRowProps) {
  const styles = useStyles();
  const { colors, edge } = useTheme();
  const texts = lines.filter((l): l is string => !!l);
  const card = appearance === 'card';
  const tone = selected ? 'active' : 'inset';
  const style = [styles.row, card ? [styles.card, edge(tone)] : styles.plain];
  const label = accessibilityLabel ?? [title, ...texts].join('. ');
  const body = (
    <>
      {card ? <SurfaceFill tone={tone} /> : null}
      {icon ? <Icon name={icon} size={20} color={selected ? colors.primary : colors.highlight} /> : null}
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{title}</AppText>
        {texts.map((line, i) => (
          <AppText key={i} variant="secondary" color="textMuted">
            {line}
          </AppText>
        ))}
      </View>
      {trailing}
      {end ? <Icon name={end} size={20} color={role === 'radio' ? colors.primary : colors.textPrimary} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {body}
      </View>
    );
  }
  const radio = role === 'radio';
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={radio ? { checked: selected } : { expanded }}
      aria-checked={radio ? selected : undefined}
      aria-expanded={expanded}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  row: { minHeight: minTouchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  card: { paddingHorizontal: spacing.sm, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: borderWidth.hairline, overflow: 'hidden' },
  plain: { paddingVertical: spacing.sm, borderTopWidth: borderWidth.hairline, borderColor: t.colors.border },
  texts: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
}));
