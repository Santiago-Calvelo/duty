import { Tabs } from 'expo-router/js-tabs';

import { DutyTabBar } from '@/components/navigation/duty-tab-bar';
import { colors } from '@/theme';

/**
 * Destinos primarios con navegación inferior propia (iconos SVG de la marca).
 * Se usa Tabs de JS en lugar de NativeTabs a propósito: ver docs/frontend-mobile-v1.md.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <DutyTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="programs" options={{ title: 'Programa' }} />
      <Tabs.Screen name="analysis" options={{ title: 'Análisis' }} />
      <Tabs.Screen name="hevy" options={{ title: 'Hevy' }} />
    </Tabs>
  );
}
