import Svg, { Path } from 'react-native-svg';

import { colors, iconStroke } from '@/theme';

/**
 * Iconos de línea en cuadrícula de 24, trazo redondeado. Vectores reales (react-native-svg).
 * `filled` aplica relleno sólido (variante activa de las pestañas).
 */
const ICON_PATHS = {
  home: ['M4 10.2 12 3.5l8 6.7v9.3a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9V21H5.5A1.5 1.5 0 0 1 4 19.5Z'],
  layers: ['M12 3 3 7.5l9 4.5 9-4.5Z', 'M3 12l9 4.5 9-4.5', 'M3 16.5 12 21l9-4.5'],
  analytics: ['M4 13h4v7H4zM10 9h4v11h-4zM16 4h4v16h-4z'],
  link: [
    'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1',
    'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  ],
  chevronRight: ['M9 5l7 7-7 7'],
  chevronLeft: ['M15 5l-7 7 7 7'],
  target: ['M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z', 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10Z', 'M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2Z'],
  calendar: [
    'M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5Z',
    'M3.5 10h17M8 3.5v4M16 3.5v4',
  ],
  dumbbell: ['M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11'],
  play: ['M8 5.5v13l10.5-6.5Z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  ring: ['M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16Z'],
  arrowUp: ['M12 19V5M6 11l6-6 6 6'],
  arrowDown: ['M12 5v14M6 13l6 6 6-6'],
  minus: ['M6 12h12'],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z', 'M12 11v5M12 8h.01'],
} as const;

export type IconName = keyof typeof ICON_PATHS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  strokeWidth?: number;
}

/** Decorativo por defecto: la etiqueta accesible la lleva el control o el texto contiguo. */
export function Icon({ name, size = 24, color = colors.textPrimary, filled = false, strokeWidth = iconStroke }: IconProps) {
  const paths = ICON_PATHS[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
    >
      {paths.map((d) => (
        <Path
          key={d}
          d={d}
          fill={filled ? color : 'none'}
          fillOpacity={filled ? 1 : 0}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
