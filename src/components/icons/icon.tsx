import { SvgXml } from 'react-native-svg';

import { SVG, type SvgKey } from '@/media/svg-sources';
import { useTheme } from '@/theme';

/** Nombre semántico de la app → icono suministrado (retícula 24, trazo 1.7, extremos redondeados). */
const FILE = {
  home: 'home',
  layers: 'layers',
  analytics: 'analysis',
  link: 'link',
  chevronRight: 'chevron-right',
  chevronLeft: 'chevron-left',
  target: 'target',
  calendar: 'calendar',
  calendarToday: 'calendar-today',
  dumbbell: 'dumbbell',
  clock: 'clock',
  play: 'play',
  check: 'check',
  checkCircle: 'check-circle',
  inProgress: 'in-progress',
  planned: 'planned',
  arrowUp: 'trend-up',
  arrowDown: 'trend-down',
  info: 'info',
  profile: 'profile',
} as const satisfies Record<string, string>;

/** Único icono que el kit no incluye (variación nula); mismo estilo que el kit. */
const MINUS_XML =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M6 12h12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

export type IconName = keyof typeof FILE | 'minus';

export interface IconProps {
  name: IconName;
  size?: number;
  /** Token de color: el SVG tiene un color por defecto, aquí se sustituye (currentColor). */
  color?: string;
  /** Variante activa; solo existe para `home`. */
  filled?: boolean;
}

/** Decorativo por defecto: la etiqueta accesible la lleva el control o el texto contiguo. */
export function Icon({ name, size = 24, color, filled = false }: IconProps) {
  const theme = useTheme();
  const xml = name === 'minus' ? MINUS_XML : SVG[`icons/${filled && name === 'home' ? 'home-active' : FILE[name]}` as SvgKey].xml;
  // position relative: en web los rellenos absolutos de las superficies se pintarían encima del icono.
  return <SvgXml xml={xml} width={size} height={size} color={color ?? theme.colors.textPrimary} style={{ position: 'relative' }} aria-hidden />;
}
