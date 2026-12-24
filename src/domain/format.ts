import { weightUnit } from './units.ts';

/** Number and label formatting (en). Sin dependencias de Intl para ser determinista en tests. */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `W03` para etiquetas de eje compactas. */
export const weekAxisLabel = (index: number) => `W${pad2(index)}`;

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

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Día de la semana, de 1 (`Mon`) a 7 (`Sun`). */
export const weekday = (day: number) => WEEKDAYS[day - 1];

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** `Monday`, de 1 a 7. */
export const weekdayName = (day: number) => WEEKDAY_NAMES[day - 1];

/** RIR de una semana: `RIR 2` o `RIR 1–3`; `null` si no hay. */
export const formatRir = (rir: { min: number; max: number } | null) => (rir ? `RIR ${rir.min === rir.max ? rir.min : `${rir.min}–${rir.max}`}` : null);

/** Músculo como lo nombra Hevy: `upper_back` → `Upper back`. */
export const formatMuscle = (muscle: string) => muscle.charAt(0).toUpperCase() + muscle.slice(1).replaceAll('_', ' ');

/** `12,340 kg`, sin decimales. */
export const formatKg = (kg: number) => `${String(Math.round(kg)).replace(/\B(?=(\d{3})+$)/g, ',')} ${weightUnit()}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `Dec 15` en la zona horaria del dispositivo. */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** Descanso entre sets, como en Hevy: 120 → `2min 0s`, 45 → `45s`. */
export function formatRest(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m === 0 ? `${seconds}s` : `${m}min ${seconds % 60}s`;
}

/** Duración de un set: 90 → `1:30`, 3600 → `1:00:00`. */
export function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = pad2(seconds % 60);
  return h > 0 ? `${h}:${pad2(m)}:${s}` : `${m}:${s}`;
}

const SET_LETTER: Record<string, string> = { warmup: 'W', dropset: 'D', failure: 'F' };

/** Etiqueta de cada set, como en Hevy: letra si es especial; solo los normales llevan número (`W W 1 2 3`). */
export function setLabels(types: string[]): string[] {
  let n = 0;
  return types.map((t) => SET_LETTER[t] ?? String(++n));
}
