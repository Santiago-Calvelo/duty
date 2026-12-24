/** Unidad de peso que el usuario eligió en Hevy. */
export type WeightUnit = 'kg' | 'lbs';

const KG_PER_LB = 0.45359237;

let unit: WeightUnit = 'kg';
/** La fija la sesión al conocer el perfil; al cambiar, la app vuelve a pedir sus datos. */
export const setWeightUnit = (next: WeightUnit | undefined) => void (unit = next === 'lbs' ? 'lbs' : 'kg');
export const weightUnit = () => unit;

/** Salto propuesto, y el mínimo que se puede pedir, en la unidad del usuario. */
export const defaultStep = () => (unit === 'lbs' ? 5 : 1);
export const minStep = () => (unit === 'lbs' ? 2.5 : 1);

const isWeight = (key: string) => key === 'kg' || key.endsWith('Kg');

function mapWeights(value: unknown, change: (n: number) => number): unknown {
  if (Array.isArray(value)) return value.map((v) => mapWeights(v, change));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, isWeight(key) && typeof v === 'number' ? change(v) : mapWeights(v, change)]));
}

/**
 * El servidor habla siempre en kilos. Con libras, los campos `kg` y `…Kg` se convierten solo acá, al entrar y al salir:
 * dentro de la app están en la unidad del usuario.
 */
export const fromServer = <T>(data: T): T => (unit === 'kg' ? data : (mapWeights(data, (kg) => Math.round((kg / KG_PER_LB) * 10) / 10) as T));
export const toServer = <T>(body: T): T => (unit === 'kg' ? body : (mapWeights(body, (lbs) => Math.round(lbs * KG_PER_LB * 1e4) / 1e4) as T));
