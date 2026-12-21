/** Number and label formatting (en). Sin dependencias de Intl para ser determinista en tests. */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `W03` para etiquetas de eje compactas. */
export const weekAxisLabel = (index: number) => `W${pad2(index)}`;

/** `W3`. */
export const weekShortLabel = (index: number) => `W${index}`;

/** `Mesocycle 02`. */
export const mesocycleLabel = (n: number) => `Mesocycle ${pad2(n)}`;

/**
 * Porcentaje con signo y una decimal, decimal point: 0.1667 → `+16.7%`.
 * Devuelve `null` si no hay valor.
 */
export function formatSignedPercent(fraction: number | null): string | null {
  if (fraction == null) return null;
  const pct = Math.round(fraction * 1000) / 10;
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  return `${sign}${Math.abs(pct).toFixed(1)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `Dec 15` en la zona horaria del dispositivo. */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** Descanso entre sets: 240 → `4m`, 90 → `1m 30s`, 45 → `45s`. */
export function formatRest(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m === 0 ? `${s}s` : s === 0 ? `${m}m` : `${m}m ${s}s`;
}
