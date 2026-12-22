import { Platform, StyleSheet, Switch, View } from 'react-native';

import type { CycleProgression } from '@/api/programs';
import { AppText } from '@/components/ui/app-text';
import { spacing, useTheme } from '@/theme';

import { WeekCounts } from './week-counts';
import { WeekTypes } from './week-types';

// En web el color del botón encendido va aparte; sin él es verde.
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};

/** Un mesociclo que puede tener sus propias reglas. `own` en `null`: sigue las generales. */
export function BlockPanel({ general, own, onChange }: { general: CycleProgression; own: CycleProgression | null; onChange: (own: CycleProgression | null) => void }) {
  const { colors } = useTheme();
  return (
    <>
      <View style={styles.toggle}>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Own settings</AppText>
          <AppText variant="secondary" color="textMuted">
            {own ? 'Changes here stay in this mesocycle' : 'Works like the Microcycle and Mesocycle tabs'}
          </AppText>
        </View>
        <Switch accessibilityLabel="Own settings" value={own != null} onValueChange={(on) => onChange(on ? general : null)} trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor="#FFFFFF" {...WEB_SWITCH} />
      </View>
      {own ? (
        <>
          <WeekTypes value={own} onChange={onChange} />
          <WeekCounts title={(weeks) => `${weeks} in this mesocycle`} value={own} onChange={onChange} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, flex: { flex: 1 } });
