import { SvgXml } from 'react-native-svg';

import { SVG } from '@/media/svg-sources';

const KEYS = {
  horizontal: 'brand/duty-logo-horizontal',
  stacked: 'brand/duty-logo',
  signature: 'brand/duty-logo-signature',
  symbol: 'brand/duty-symbol',
} as const;

export interface DutyLogoProps {
  /** `horizontal`: cabeceras. `symbol`: compacto. `stacked`/`signature`: momentos de marca. */
  layout?: keyof typeof KEYS;
  /** Ancho en px; el alto sigue la proporción del SVG original (sin deformar). */
  width?: number;
}

/** Marca de Duty: renderiza el SVG original suministrado, sin redibujarlo ni alterar su geometría. */
export function DutyLogo({ layout = 'horizontal', width = 160 }: DutyLogoProps) {
  const asset = SVG[KEYS[layout]];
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
