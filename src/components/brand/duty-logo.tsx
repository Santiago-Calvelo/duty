import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { colors, palette } from '@/theme';

import {
  LOCKUP_HORIZONTAL,
  LOCKUP_STACKED,
  SYMBOL_PATHS,
  SYMBOL_VIEWBOX,
  WORDMARK_GAP,
  WORDMARK_LETTERS,
  type Lockup,
  type LockupPart,
} from './brand-paths';

type Ink = { white: string; patch: string };

const part = (p: LockupPart) => `translate(${p.x} ${p.y}) scale(${p.scale})`;

/** Los cinco trazados del símbolo, en coordenadas de `SYMBOL_VIEWBOX`. */
function SymbolShapes({ ink }: { ink: Ink }) {
  return (
    <>
      <Path d={SYMBOL_PATHS.finLine} fill={ink.white} fillRule="evenodd" />
      <Path d={SYMBOL_PATHS.crescent} fill={ink.white} fillRule="evenodd" />
      <Path d={SYMBOL_PATHS.eyePatch} fill={ink.white} fillRule="evenodd" />
      <Path d={SYMBOL_PATHS.bellyPatch} fill={ink.patch} fillRule="evenodd" />
      <Path d={SYMBOL_PATHS.flankPatch} fill={ink.patch} fillRule="evenodd" />
    </>
  );
}

/** Desplazamiento horizontal de cada letra; constante (la geometría no cambia). */
const LETTER_OFFSETS = WORDMARK_LETTERS.map((_, i) =>
  WORDMARK_LETTERS.slice(0, i).reduce((sum, l) => sum + l.width + WORDMARK_GAP, 0),
);

function WordmarkShapes({ fill }: { fill: string }) {
  return (
    <>
      {WORDMARK_LETTERS.map((letter, i) => (
        <Path key={letter.char} transform={`translate(${LETTER_OFFSETS[i]} 0)`} d={letter.d} fill={fill} fillRule="evenodd" />
      ))}
    </>
  );
}

function useInk(monochrome: boolean | undefined, color: string | undefined) {
  const rawId = useId();
  const gradientId = `duty-patch-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const ink: Ink = monochrome
    ? { white: color ?? colors.textPrimary, patch: color ?? colors.textPrimary }
    : { white: palette.orcaWhite, patch: `url(#${gradientId})` };
  return { ink, gradientId, needsGradient: !monochrome };
}

function PatchGradient({ id }: { id: string }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={palette.orcaWhite} />
        <Stop offset="1" stopColor={palette.glacialCyan} />
      </LinearGradient>
    </Defs>
  );
}

export interface DutySymbolProps {
  /** Ancho en px; el alto sigue la proporción del símbolo. */
  width?: number;
  monochrome?: boolean;
  color?: string;
  accessibilityLabel?: string;
}

/** Símbolo de la orca (trazo vectorial del concepto aprobado). */
export function DutySymbol({ width = 120, monochrome, color, accessibilityLabel = 'Duty' }: DutySymbolProps) {
  const { ink, gradientId, needsGradient } = useInk(monochrome, color);
  const { x, y, width: vw, height: vh } = SYMBOL_VIEWBOX;
  return (
    <Svg
      width={width}
      height={(width * vh) / vw}
      viewBox={`${x} ${y} ${vw} ${vh}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {needsGradient ? <PatchGradient id={gradientId} /> : null}
      <SymbolShapes ink={ink} />
    </Svg>
  );
}

export interface DutyLogoProps {
  /** `stacked`: símbolo sobre el wordmark. `horizontal`: lado a lado (cabeceras). */
  layout?: 'stacked' | 'horizontal';
  width?: number;
  monochrome?: boolean;
  color?: string;
}

const LOCKUPS: Record<NonNullable<DutyLogoProps['layout']>, Lockup> = {
  stacked: LOCKUP_STACKED,
  horizontal: LOCKUP_HORIZONTAL,
};

/** Logotipo completo: símbolo + wordmark DUTY (trazados, sin fuentes). */
export function DutyLogo({ layout = 'horizontal', width = 140, monochrome, color }: DutyLogoProps) {
  const lockup = LOCKUPS[layout];
  const { ink, gradientId, needsGradient } = useInk(monochrome, color);
  return (
    <Svg
      width={width}
      height={(width * lockup.height) / lockup.width}
      viewBox={`0 0 ${lockup.width} ${lockup.height}`}
      accessibilityRole="image"
      accessibilityLabel="Duty"
    >
      {needsGradient ? <PatchGradient id={gradientId} /> : null}
      <G transform={part(lockup.symbol)}>
        <G transform={`translate(${-SYMBOL_VIEWBOX.x} ${-SYMBOL_VIEWBOX.y})`}>
          <SymbolShapes ink={ink} />
        </G>
      </G>
      <G transform={part(lockup.wordmark)}>
        <WordmarkShapes fill={ink.white} />
      </G>
    </Svg>
  );
}
