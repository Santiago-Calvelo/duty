import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { BottomNavigation, type NavItem } from '@/components/ui/bottom-navigation';

/** Destinos primarios, en orden. `key` coincide con el nombre de la ruta en `src/app/(tabs)`. */
export const PRIMARY_DESTINATIONS: readonly NavItem[] = [
  { key: 'index', label: 'Inicio', icon: 'home' },
  { key: 'programs', label: 'Programa', icon: 'layers' },
  { key: 'analysis', label: 'Análisis', icon: 'analytics' },
  { key: 'hevy', label: 'Hevy', icon: 'link' },
];

/** Adaptador entre el estado del router y la navegación inferior presentacional. */
export function DutyTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const activeRoute = state.routes[state.index];
  const items = PRIMARY_DESTINATIONS.filter((item) => state.routes.some((r) => r.name === item.key));

  const onNavigate = (key: string) => {
    const route = state.routes.find((r) => r.name === key);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.key !== activeRoute.key && !event.defaultPrevented) navigateToTab(route.key);
  };

  return <BottomNavigation items={items} activeKey={activeRoute.name} onNavigate={onNavigate} />;
}
