import Svg, { Line, Text as SvgText } from 'react-native-svg';

import { fontFamily } from '@/theme';

export interface DepthGaugeProps {
  height: number;
  /** Color de las marcas (sobre fotografía oscura). */
  color: string;
}

const STEP = 12;
const MAJOR_EVERY = 5;
const WIDTH = 34;
/** Margen superior para que la primera etiqueta no se recorte. */
const PAD = 8;

/** Regla de profundidad: detalle técnico decorativo (no representa datos). Vector, sin animación. */
export function DepthGauge({ height, color }: DepthGaugeProps) {
  const ticks = Math.floor(height / STEP);
  return (
    <Svg width={WIDTH} height={height + PAD} aria-hidden>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const major = i % MAJOR_EVERY === 0;
        const y = PAD + i * STEP + 0.5;
        return (
          <Line key={i} x1={0} y1={y} x2={major ? 12 : 6} y2={y} stroke={color} strokeWidth={1} opacity={major ? 0.7 : 0.35} />
        );
      })}
      {Array.from({ length: Math.floor(ticks / MAJOR_EVERY) + 1 }, (_, i) => (
        <SvgText key={i} x={17} y={PAD + i * STEP * MAJOR_EVERY + 3} fill={color} fontSize={9} fontFamily={fontFamily.monoRegular} opacity={0.6}>
          {String(i * 10).padStart(2, '0')}
        </SvgText>
      ))}
    </Svg>
  );
}
