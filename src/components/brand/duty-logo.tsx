import { SvgXml } from 'react-native-svg';

import { SVG } from '@/media/svg-sources';
import { useTheme } from '@/theme';

const KEYS = {
  horizontal: 'brand/duty-logo-horizontal',
  stacked: 'brand/duty-logo',
  signature: 'brand/duty-logo-signature',
  symbol: 'brand/duty-symbol',
} as const;

/** Tema Surface (fondo claro): logos propios del kit. La firma no tiene variante y usa la estándar. */
const SURFACE = {
  horizontal: 'brand/duty-logo-horizontal-surface',
  stacked: 'brand/duty-logo-surface',
  signature: 'brand/duty-logo-signature',
  symbol: 'brand/duty-symbol-surface',
} as const;

export interface DutyLogoProps {
  /** `horizontal`: cabeceras. `symbol`: compacto. `stacked`/`signature`: momentos de marca. */
  layout?: keyof typeof KEYS;
  /** Ancho en px; el alto sigue la proporción del SVG original (sin deformar). */
  width?: number;
}

/** Marca de Duty: renderiza el SVG original suministrado, sin redibujarlo ni alterar su geometría. */
export function DutyLogo({ layout = 'horizontal', width = 160 }: DutyLogoProps) {
  const surface = useTheme().scheme === 'surface';
  const asset = SVG[(surface ? SURFACE : KEYS)[layout]];
  return (
    <SvgXml
      xml={asset.xml}
      width={width}
      height={(width * asset.height) / asset.width}
      accessibilityRole="image"
      accessibilityLabel="Duty"
    />
  );
}
