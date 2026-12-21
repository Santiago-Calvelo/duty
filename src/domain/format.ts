/** Formato de números y etiquetas (es). Sin dependencias de Intl para ser determinista en tests. */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `W03` para etiquetas de eje compactas. */
export const weekAxisLabel = (index: number) => `W${pad2(index)}`;

/** `S3`. */
export const weekShortLabel = (index: number) => `S${index}`;

/** `Mesociclo 02`. */
export const mesocycleLabel = (n: number) => `Mesociclo ${pad2(n)}`;

/**
 * Porcentaje con signo y una decimal, coma decimal: 0.1667 → `+16,7 %`.
 * Devuelve `null` si no hay valor.
 */
export function formatSignedPercent(fraction: number | null): string | null {
  if (fraction == null) return null;
  const pct = Math.round(fraction * 1000) / 10;
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  return `${sign}${Math.abs(pct).toFixed(1).replace('.', ',')} %`;
}
