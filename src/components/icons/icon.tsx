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
  chevronDown: 'chevron-down',
  edit: 'edit',
  volume: 'volume',
  sync: 'sync',
  warning: 'warning',
} as const satisfies Record<string, string>;

/** Iconos que el kit no incluye; mismo estilo que el kit. */
const drawn = (d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const DRAWN = { minus: drawn('M6 12h12'), plus: drawn('M6 12h12M12 6v12'), trophy: drawn('M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4') };

export type IconName = keyof typeof FILE | keyof typeof DRAWN;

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
  const xml = name === 'minus' || name === 'plus' || name === 'trophy' ? DRAWN[name] : SVG[`icons/${filled && name === 'home' ? 'home-active' : FILE[name]}` as SvgKey].xml;
  // position relative: en web los rellenos absolutos de las superficies se pintarían encima del icono.
  // key: en Android, al cambiar de dibujo sin remontar, el trazo conserva el relleno del anterior y Home queda en negro.
  return <SvgXml key={xml} xml={xml} width={size} height={size} color={color ?? theme.colors.textPrimary} style={{ position: 'relative' }} aria-hidden />;
}
