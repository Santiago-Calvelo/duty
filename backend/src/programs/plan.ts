import type { HevyRoutineRaw } from '../hevy/routes';

/** Unidad de peso del usuario en Hevy. DUTY y la API de Hevy guardan siempre kilos; esta decide a qué se redondea. */
export type WeightUnit = 'kg' | 'lbs';
const KG_PER_LB = 0.45359237;

/** Reglas de un mesociclo: generan una propuesta que el usuario ajusta semana a semana (RN-28, RN-31). */
export interface Progression {
  /** Qué sube: el peso cada semana; las reps y cada `stepWeeks` semanas el peso; el % del 1RM; o nada (`hold`). */
  mode: 'weight' | 'reps' | 'percent' | 'hold';
  /** Salto de peso, en kilos, cada vez que sube. */
  stepKg: number;
  /** Sale del usuario, no se guarda con el programa. Sin ella, kilos. */
  unit?: WeightUnit;
  /** Modo `reps`: reps que se suman por semana y semanas mínimas con cada peso; al subirlo, vuelven al inicio. */
  stepReps: number;
  stepWeeks: number;
  /** Modo `percent`: % del 1RM en la primera y la última semana de carga. */
  pctStart: number;
  pctEnd: number;
  rirStart: number;
  rirEnd: number;
  /** Modo `percent`: solo los ejercicios principales van por %; los accesorios, por reps. */
  mainOnly: boolean;
  /** Sets de la primera y la última semana de carga, en % de los de la rutina. */
  setsStartPct: number;
  setsEndPct: number;
  /** La última semana del bloque es de descarga. */
  deload: boolean;
  /** Reducción en la descarga, en porcentaje (RN-35). */
  deloadLoadPct: number;
  deloadSetsPct: number;
  /** Cuántas semanas hay de cada tipo, en este orden, y cómo es cada una. Con esto no se usan `rir*`, `pct*`, `sets*`, `deload` ni `deloadSetsPct`. */
  cycle?: Cycle;
}

export type WeekKind = 'normal' | 'load' | 'deload';

/** Un tipo de semana. `pct`: % del 1RM, en modo `percent`. */
export interface WeekType {
  weeks: number;
  /** Sets de más o de menos que en la rutina. */
  sets?: number;
  /** Lo mismo en % de los de la rutina: programas y versiones de la app anteriores a `sets`. */
  setsPct?: number;
  rir: number;
  pct: number;
  /**
   * Reps que cambian respecto a las de la rutina; en las de carga del modo `reps`, se acumulan semana a semana.
   * Sin este dato, el programa es anterior a estas reglas.
   */
  reps?: number;
}

/** Normal repite; carga sube lo que indique `mode`; descarga baja. `pctStep`: lo que suma cada semana de carga después de la primera. */
export interface Cycle {
  normal: WeekType;
  load: WeekType & { pctStep: number };
  deload: WeekType;
  /** Complementarios en las semanas de carga: siguen como en una normal o suman una rep. */
  accessories?: 'same' | 'reps';
}

export interface Block {
  weeks: number;
  progression: Progression;
}

export interface PlanSet {
  setType: string;
  repsMin: number | null;
  repsMax: number | null;
  loadValue: number | null;
  rir: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  customMetric: number | null;
}

export interface WeekRule {
  /** Semana dentro del programa, desde 1. */
  week: number;
  block: number;
  deload: boolean;
  /** Tipo de semana; `null` en los mesociclos sin `cycle`, donde el plan sube todas las de carga. */
  kind: WeekKind | null;
  rir: number;
  /** Sets de la semana, en % de los de la rutina (en la descarga, antes de descargar). */
  setsPct: number;
  /** El peso puede subir esta semana, sin esperar a cumplir `stepWeeks`. */
  raise: boolean;
  /** % del 1RM; `null` si la semana no va por porcentaje. */
  pct: number | null;
  rules: Progression;
}

export const isWork = (s: { setType: string }) => s.setType !== 'warmup';
// Cuatro decimales: con dos, 280 lb guardadas en kilos volverían como 280,01.
const round = (n: number, step = 0.0001) => Math.round(Math.round(n / step) * step * 1e4) / 1e4;

type RawExercise = NonNullable<HevyRoutineRaw['exercises']>[number];

export const setsFromHevy = (e: RawExercise): PlanSet[] =>
  (e.sets ?? []).map((s) => ({
    setType: s.type,
    repsMin: s.rep_range?.start ?? s.reps ?? null,
    repsMax: s.rep_range?.end ?? s.reps ?? null,
    loadValue: s.weight_kg ?? null,
    rir: null,
    durationSeconds: s.duration_seconds ?? null,
    distanceMeters: s.distance_meters ?? null,
    customMetric: s.custom_metric ?? null,
  }));

/** ¿Es un accesorio? Con 12 reps o más en la rutina, o sin 1RM, un % alto no tiene sentido. Supuesto de DUTY. */
const ACCESSORY_REPS = 12;
const isAccessory = (base: PlanSet[], exerciseType: string | null) => !usesOneRepMax(exerciseType) || !base.some((s) => isWork(s) && s.repsMin && s.repsMin < ACCESSORY_REPS);

/** Las reglas de un ejercicio: con `mainOnly`, los accesorios progresan por reps mientras los principales van por %. */
export function rulesFor(weeks: WeekRule[], base: PlanSet[], exerciseType: string | null): WeekRule[] {
  if (!isAccessory(base, exerciseType)) return weeks;
  return weeks.map((w, i) => (w.rules.mode === 'percent' && w.rules.mainOnly ? { ...w, pct: null, raise: i > 0 && !w.kind && !w.deload && weeks[i - 1].block !== w.block, rules: { ...w.rules, mode: 'reps' } } : w));
}

/** Las semanas de un mesociclo armado por tipos de semana. */
function cycleRules(rules: Progression, cycle: Cycle, block: number, before: number): WeekRule[] {
  const kinds = (['normal', 'load', 'deload'] as const).flatMap((kind) => Array.from({ length: cycle[kind].weeks }, (_, nth) => ({ kind, nth })));
  return kinds.map(({ kind, nth }, i) => {
    const deload = kind === 'deload';
    const pct = cycle[kind].pct + (kind === 'load' ? nth * cycle.load.pctStep : 0);
    return {
      week: before + i + 1,
      block,
      deload,
      kind,
      rir: cycle[kind].rir,
      setsPct: deload ? 100 : (cycle[kind].setsPct ?? 100),
      raise: before + i > 0 && kind === 'load' && rules.mode === 'weight',
      pct: rules.mode === 'percent' ? Math.min(100, pct) : null,
      rules: { ...rules, deloadSetsPct: 100 - (cycle.deload.setsPct ?? 100) },
    };
  });
}

/** Todas las semanas del programa; el RIR va de `rirStart` a `rirEnd` a lo largo de las semanas de carga. */
export function weekRules(blocks: Block[]): WeekRule[] {
  const out: WeekRule[] = [];
  blocks.forEach(({ weeks, progression: rules }, block) => {
    if (rules.cycle) {
      out.push(...cycleRules(rules, rules.cycle, block, out.length));
      return;
    }
    const loading = rules.deload ? weeks - 1 : weeks;
    for (let i = 0; i < weeks; i++) {
      const deload = i >= loading;
      const between = (from: number, to: number) => (deload || loading < 2 ? from : from + ((to - from) * i) / (loading - 1));
      out.push({
        week: out.length + 1,
        block,
        deload,
        kind: null,
        rir: Math.round(between(rules.rirStart, rules.rirEnd)),
        setsPct: deload ? rules.setsEndPct : between(rules.setsStartPct, rules.setsEndPct),
        raise: out.length > 0 && !deload && (rules.mode === 'weight' || (rules.mode === 'reps' && i === 0)),
        pct: rules.mode === 'percent' && !deload ? round(between(rules.pctStart, rules.pctEnd), 0.5) : null,
        rules,
      });
    }
  });
  return out;
}

// En los ejercicios asistidos el peso es la ayuda: progresar es quitarla.
const direction = (exerciseType: string | null) => (exerciseType === 'bodyweight_assisted_reps' ? -1 : 1);
const kgPer = (rules: Progression) => (rules.unit === 'lbs' ? KG_PER_LB : 1);
/** El salto en la unidad del usuario. En libras se recupera el medio que se pierde al pasar por kilos. */
const stepOf = (rules: Progression) => (rules.unit === 'lbs' ? round(rules.stepKg / KG_PER_LB, 0.5) : rules.stepKg);
/** Los pesos que propone DUTY son múltiplos de 1 kg; con saltos de 2,5 o 1,25 kg, del salto. En libras, de 1, o de 5 o 2,5. */
function plate(rules: Progression): number {
  const [step, big] = [stepOf(rules), rules.unit === 'lbs' ? 5 : 2.5];
  return step % big === 0 ? big : step % (big / 2) === 0 ? big / 2 : 1;
}
export const plateKg = (rules: Progression) => round(plate(rules) * kgPer(rules));
/** Lleva unos kilos al múltiplo de `step` más cercano, en la unidad del usuario. */
const snap = (kg: number, step: number, rules: Progression) => round(round(kg / kgPer(rules), step) * kgPer(rules));
// Al sumar un salto se admite el medio kilo: si no, 82,5 + 1 daría 84.
const grid = (rules: Progression) => (kg: number) => snap(kg, plate(rules) === 1 ? 0.5 : plate(rules), rules);
const deloaded = (kg: number, rules: Progression, dir: number) => snap(kg * (1 - (dir * rules.deloadLoadPct) / 100), plate(rules), rules);
const jumped = (kg: number, rules: Progression, dir: number) => Math.max(0, grid(rules)(kg + dir * stepOf(rules) * kgPer(rules)));

/**
 * Lo que puede crecer el peso por semana. Un salto de 2,5 kg es un 3 % en un press de 80 kg y un 25 % en unas
 * elevaciones de 10 kg: el salto espera a que las semanas acumuladas lo justifiquen. Supuesto de DUTY, a ajustar con el uso.
 */
const WEEKLY_GROWTH = 0.025;

/** Lleva el set más pesado a `kg`; los demás se mueven lo mismo, así se conservan pirámides y back-offs. */
export function shiftTo(sets: PlanSet[], kg: number, toGrid: (kg: number) => number = (n) => round(n)): PlanSet[] {
  const top = topLoad(sets);
  return top == null ? sets : sets.map((s) => (isWork(s) && s.loadValue != null ? { ...s, loadValue: Math.max(0, toGrid(s.loadValue + kg - top)) } : s));
}

const percentOf = (oneRepMax: number, pct: number, rules: Progression) => snap((oneRepMax * pct) / 100, plate(rules), rules);

/** El 1RM solo tiene sentido si el peso anotado es toda la carga: ni asistidos, ni lastre, ni tiempo. */
export const usesOneRepMax = (exerciseType: string | null) => exerciseType === 'weight_reps';

/**
 * 1RM estimado con la fórmula de Epley. Usa el set de trabajo con menos reps, porque la fórmula se aleja cuanto más largo es
 * el set; a igual reps, el más pesado. Es una referencia: el usuario puede escribir el suyo.
 */
export function estimateOneRepMax(sets: PlanSet[], exerciseType: string | null): number | null {
  if (!usesOneRepMax(exerciseType)) return null;
  const [best] = sets.filter((s) => isWork(s) && s.loadValue && s.repsMax).sort((a, b) => a.repsMax! - b.repsMax! || b.loadValue! - a.loadValue!);
  return best ? round(best.loadValue! * (best.repsMax === 1 ? 1 : 1 + best.repsMax! / 30), 0.5) : null;
}

/** Baja las reps a las que permite el peso según Epley, dejando `rir` en reserva. Nunca las sube. */
function fitReps(s: PlanSet, oneRepMax: number, rir: number): PlanSet {
  if (!isWork(s) || !s.loadValue) return s;
  // 1e-6: 100 / 75 da 9,999… reps en lugar de 10.
  const most = Math.max(1, Math.floor(30 * (oneRepMax / s.loadValue - 1) - (s.setType === 'normal' ? rir : 0) + 1e-6));
  return { ...s, repsMin: s.repsMin && Math.min(s.repsMin, most), repsMax: s.repsMax && Math.min(s.repsMax, most) };
}

/** Con `count` sets de trabajo: sobran los últimos, o se repite el último. */
const resize = (sets: PlanSet[], count: number) => (sets.filter(isWork).length === count ? sets : applyEdit(sets, { week: 0, sets: count }));

/** Propuesta de sets de un ejercicio para cada semana, a partir de los de la rutina de Hevy. */
export function generate(base: PlanSet[], weeks: WeekRule[], exerciseType: string | null, oneRepMax: number | null): PlanSet[][] {
  const dir = direction(exerciseType);
  const loaded = topLoad(base) != null;
  let current = base; // con las reps de la rutina, o las que permite el % del 1RM
  const workSets = base.filter(isWork).length;
  let volume: PlanSet[] | null = null; // último peso fuera de los bloques por %
  let heavy = false; // la última semana de carga fue por %
  let pending = 0; // kilos que ese peso podría haber subido durante un bloque por %
  let extra = 0; // reps ganadas desde la última subida de peso
  let held = 0; // semanas de carga con este peso
  let credit = 0; // kilos que el peso ya podría haber subido
  return rulesFor(weeks, base, exerciseType).map(({ deload, rir, setsPct, raise, pct, rules }, i) => {
    if (!deload) {
      held++;
      if (pct != null && oneRepMax != null) {
        // Por porcentaje, las reps parten siempre de las de la rutina: una semana más liviana las recupera.
        // El máximo crece con lo ganado en los bloques anteriores: si no, el bloque pesado empezaría más liviano que el previo.
        const max = Math.max(oneRepMax, (volume && estimateOneRepMax(volume, exerciseType)) ?? 0);
        current = shiftTo(current, percentOf(max, pct, rules), grid(rules)).map((s, n) => fitReps({ ...s, repsMin: base[n].repsMin, repsMax: base[n].repsMax }, max, rir));
        pending += (topLoad(volume ?? base) ?? 0) * WEEKLY_GROWTH;
        heavy = true;
        [extra, held, credit] = [0, 1, 0];
      } else if (i > 0 && pct == null) {
        // Al volver a un bloque por reps, se retoman el peso y las reps de antes del bloque por %.
        if (heavy && rules.mode === 'reps') [current, credit] = [volume ?? base, pending];
        // El primer peso es el de la rutina; cada bloque sigue desde la última semana de carga del anterior.
        const top = topLoad(current) ?? 0;
        const jump = jumped(top, rules, dir) - top;
        credit += top * WEEKLY_GROWTH;
        // Si el peso anotado no es toda la carga (asistidos, lastre), no hay con qué comparar el salto.
        if (loaded && rules.mode !== 'hold' && (raise || held > rules.stepWeeks) && (credit >= jump || !usesOneRepMax(exerciseType))) {
          current = current.map((s) => (isWork(s) && s.loadValue != null ? { ...s, loadValue: jumped(s.loadValue, rules, dir) } : s));
          [extra, held, credit] = [0, 1, Math.max(0, credit - jump)];
        } else if (rules.mode === 'reps') extra += rules.stepReps;
      }
      if (pct == null || oneRepMax == null) [volume, pending, heavy] = [current, 0, false];
    }
    const added = deload && loaded ? 0 : extra;
    const withReps = (s: PlanSet) => (isWork(s) && added ? { ...s, repsMin: s.repsMin && s.repsMin + added, repsMax: s.repsMax && s.repsMax + added } : s);
    const withRir = (s: PlanSet) => ({ ...withReps(s), rir: s.setType === 'normal' && s.durationSeconds == null && s.distanceMeters == null ? rir : null });
    const count = Math.max(1, Math.round((workSets * setsPct) / 100));
    if (deload) {
      return resize(current, Math.max(1, Math.ceil(count * (1 - rules.deloadSetsPct / 100))))
        .map((s) => withRir(isWork(s) && s.loadValue != null ? { ...s, loadValue: deloaded(s.loadValue, rules, dir) } : s));
    }
    return (workSets ? resize(current, count) : current).map(withRir);
  });
}

const workLoads = (sets: PlanSet[]) => sets.filter(isWork).map((s) => s.loadValue);

/** Pone pesos a los sets de trabajo, en orden; si hay más sets que pesos, repite el último. */
function withLoads(sets: PlanSet[], loads: (number | null)[]): PlanSet[] {
  let n = 0;
  return sets.map((s) => (isWork(s) ? { ...s, loadValue: loads[Math.min(n++, loads.length - 1)] ?? null } : s));
}

/** Semanas en las que puede subir el peso. Por peso, todas las de carga; por reps, las que ya lo suben en el plan. */
export function raises(sets: PlanSet[][], weeks: WeekRule[]): boolean[] {
  let last: number | null = null;
  return weeks.map(({ deload, raise, rules }, i) => {
    if (deload) return false;
    const before = last;
    last = topLoad(sets[i]);
    return rules.mode === 'reps' || (hasWeekTypes(rules) && rules.mode === 'weight') ? before != null && last !== before : raise;
  });
}

/** El programa se armó con las reglas por tipo de semana, en las que nunca suben el peso y las reps a la vez. */
export const hasWeekTypes = (rules: Progression) => rules.cycle?.load.reps != null;

/** La etiqueta que propone DUTY: con 12 reps o más, o sin reps, es complementario. */
export const accessoryByDefault = (base: PlanSet[]) => !base.some((s) => isWork(s) && (s.repsMin ?? s.repsMax ?? Infinity) < ACCESSORY_REPS);

/** Las reglas de un ejercicio con tipos de semana: un complementario no va por % ni recibe la carga de los principales. */
export function rulesByTag(weeks: WeekRule[], accessory: boolean): WeekRule[] {
  if (!accessory) return weeks;
  return weeks.map((w) => {
    const { normal, accessories } = w.rules.cycle!;
    const same = w.kind === 'load' && accessories !== 'reps';
    const byReps = w.rules.mode === 'percent' || (w.kind === 'load' && accessories === 'reps');
    return { ...w, pct: null, rir: same ? normal.rir : w.rir, setsPct: w.deload ? w.setsPct : (normal.setsPct ?? 100), rules: { ...w.rules, mode: byReps ? 'reps' : w.rules.mode } };
  });
}

/**
 * El plan de un ejercicio con tipos de semana. Cada semana sube una sola cosa: el peso (y las reps quedan iguales o
 * bajan), las reps (y el peso no se mueve) o el % del 1RM (y las reps son las que permite). Un mesociclo empieza un paso más
 * arriba que como empezó el anterior, no desde su peso máximo: con el RIR de una semana normal no saldría.
 */
export function generateByType(base: PlanSet[], weeks: WeekRule[], exerciseType: string | null, oneRepMax: number | null, accessory: boolean): PlanSet[][] {
  const dir = direction(exerciseType);
  const top = topLoad(base);
  const counted = base.some((s) => isWork(s) && (s.repsMin || s.repsMax));
  const workSets = base.filter(isWork).length;
  // Si el peso anotado no es toda la carga (asistidos, lastre), no hay con qué comparar el salto.
  const realistic = (credit: number, jump: number) => jump > 0 && (credit >= jump || !usesOneRepMax(exerciseType));
  let start = top ?? 0; // peso con el que empieza el mesociclo
  let extra = 0; // reps que suma un mesociclo cuando el peso todavía no puede subir
  let credit = 0; // kilos que `start` ya podría haber subido
  let loads = 0; // semanas de carga del mesociclo hasta ahora
  let kg = start; // peso de la semana
  let room = 0; // lo mismo que `credit`, dentro del mesociclo
  let gained = 0; // reps de las semanas de carga
  return rulesByTag(weeks, accessory).map(({ kind, block, rir, pct, rules }, i) => {
    const { normal, load, deload, accessories } = rules.cycle!;
    if (i > 0 && weeks[i - 1].block !== block) {
      // Un mesociclo sin carga mantiene: el siguiente empieza igual.
      if (loads) {
        const next = jumped(start, rules, dir);
        const jump = Math.abs(next - start);
        if (top != null && realistic(credit, jump)) [start, credit, extra] = [next, Math.max(0, credit - jump), 0];
        else extra++;
      }
      [loads, kg, room, gained] = [0, start, 0, 0];
    }
    if (kind !== 'deload') credit += start * WEEKLY_GROWTH;
    if (kind !== 'deload' && i > 0 && weeks[i - 1].block === block) room += start * WEEKLY_GROWTH;
    const byPercent = pct != null && oneRepMax != null && top != null;
    if (kind === 'load') {
      loads++;
      if (accessory) gained += accessories === 'reps' ? 1 : 0;
      else if (rules.mode === 'reps') gained += load.reps!;
      else if (rules.mode === 'weight' && top != null) {
        const next = jumped(kg, rules, dir);
        const jump = Math.abs(next - kg);
        // Mientras el peso espera, suben las reps; cuando salta, quedan como en la rutina o menos.
        if (realistic(room, jump)) [kg, room, gained] = [next, Math.max(0, room - jump), Math.min(0, load.reps!)];
        else gained++;
      } else if (!byPercent) gained++; // sin peso o sin 1RM, solo pueden subir las reps
    }
    // Los sets extra de una semana de carga son para los principales con reps.
    const type = kind === 'deload' ? deload : kind === 'load' && counted && !accessory ? load : normal;
    const byPct = (workSets * (type.setsPct ?? 100)) / 100;
    const count = type.sets != null ? workSets + type.sets : kind === 'deload' ? Math.ceil(byPct) : Math.round(byPct);
    const by = kind === 'deload' ? Math.min(0, deload.reps ?? 0) : extra + (kind === 'load' ? gained : 0);
    const move = (n: number | null) => n && Math.max(1, n + by);
    let sets = workSets ? resize(base, Math.max(1, count)) : base;
    sets = sets.map((s) => (isWork(s) ? { ...s, repsMin: move(s.repsMin), repsMax: move(s.repsMax) } : s));
    if (byPercent) {
      // El 1RM crece con cada mesociclo lo necesario para que la semana normal suba el mismo paso.
      const max = oneRepMax + ((start - top) * 100) / normal.pct;
      sets = shiftTo(sets, percentOf(max, pct, rules), grid(rules)).map((s) => fitReps(s, max, rir));
    } else if (top != null) {
      // La descarga parte del peso alcanzado, pero nunca pesa más que la semana normal.
      const lighter = dir > 0 ? Math.min : Math.max;
      const target = kind === 'deload' && rules.mode === 'weight' ? lighter(start, deloaded(kg, rules, dir)) : kg;
      // El peso de la rutina no se redondea mientras no cambie.
      if (target !== top) sets = shiftTo(sets, target, grid(rules));
    }
    return sets.map((s) => ({ ...s, rir: s.setType === 'normal' && s.durationSeconds == null && s.distanceMeters == null ? rir : null }));
  });
}

/** El plan de un ejercicio, con las reglas con las que se armó el programa. */
export const planExercise = (base: PlanSet[], weeks: WeekRule[], exerciseType: string | null, oneRepMax: number | null, accessory: boolean): PlanSet[][] =>
  weeks.every((w) => hasWeekTypes(w.rules)) ? generateByType(base, weeks, exerciseType, oneRepMax, accessory) : generate(base, weeks, exerciseType, oneRepMax);

/** Lleva las reps de una semana a las de `target`, y el peso a `kg` más, sin cambiar cuántos sets tiene. */
function moveTo(week: PlanSet[], target: PlanSet[], kg: number): PlanSet[] {
  const own = target.filter(isWork);
  const top = topLoad(target);
  let n = 0;
  const moved = week.map((s) => {
    if (!isWork(s) || !own.length) return s;
    const from = own[Math.min(n++, own.length - 1)];
    return { ...s, repsMin: from.repsMin, repsMax: from.repsMax };
  });
  return top == null ? moved : shiftTo(moved, top + kg);
}

/**
 * Un cambio de salto o de 1RM en un programa con tipos de semana: `target` es el plan armado con el dato nuevo.
 * Con otro salto, las semanas posteriores a `fromWeek` siguen desde donde está el plan; con otro 1RM, las que van por % toman sus pesos.
 */
export function retarget(sets: PlanSet[][], weeks: WeekRule[], target: PlanSet[][], fromWeek: number, change: 'step' | 'oneRepMax'): PlanSet[][] {
  const byPercent = (w: WeekRule) => w.pct != null;
  if (change === 'oneRepMax') return sets.map((week, i) => (weeks[i].week < fromWeek || !byPercent(weeks[i]) ? week : moveTo(week, target[i], 0)));
  const at = Math.max(0, weeks.findLastIndex((w) => w.week <= fromWeek && !w.deload && !byPercent(w)));
  const kg = (topLoad(sets[at]) ?? 0) - (topLoad(target[at]) ?? 0);
  return sets.map((week, i) => (weeks[i].week <= fromWeek || byPercent(weeks[i]) ? week : moveTo(week, target[i], kg)));
}

/** Cambia el salto de peso de un ejercicio desde `fromWeek`, con el mismo criterio de crecimiento que `generate`; las semanas anteriores (RN-34) y las que van por % no se tocan. */
export function restep(sets: PlanSet[][], weeks: WeekRule[], fromWeek: number, stepKg: number, exerciseType: string | null): PlanSet[][] {
  const dir = direction(exerciseType);
  const up = raises(sets, weeks);
  // Los pesos parten de la última semana de carga hasta `fromWeek`.
  const start = Math.max(0, weeks.findLastIndex((w) => w.week <= fromWeek && !w.deload));
  let loads = workLoads(sets[start]);
  let credit = 0;
  return sets.map((week, i) => {
    if (weeks[i].week <= fromWeek) return week;
    const { deload, rules } = weeks[i];
    if (rules.mode === 'percent' && usesOneRepMax(exerciseType)) {
      if (!deload) loads = workLoads(week);
      return week;
    }
    const step = { ...rules, stepKg };
    const top = Math.max(0, ...loads.map((kg) => kg ?? 0));
    const jump = jumped(top, step, dir) - top;
    if (!deload) credit += top * WEEKLY_GROWTH;
    // Por reps, el plan ya eligió las semanas: las reps vuelven al inicio en ellas.
    if (up[i] && (credit >= jump || rules.mode === 'reps' || !usesOneRepMax(exerciseType))) {
      loads = loads.map((kg) => (kg == null ? null : jumped(kg, step, dir)));
      credit = Math.max(0, credit - jump);
    }
    return withLoads(week, deload ? loads.map((kg) => (kg == null ? null : deloaded(kg, step, dir))) : loads);
  });
}

/** Recalcula con otro 1RM los mesociclos por porcentaje desde `fromWeek`. Los demás conservan sus pesos. */
export function repercent(sets: PlanSet[][], weeks: WeekRule[], fromWeek: number, oneRepMax: number): PlanSet[][] {
  let loads: (number | null)[] = [];
  return sets.map((week, i) => {
    const { deload, pct, rules } = weeks[i];
    if (rules.mode !== 'percent') return week;
    if (pct == null) return weeks[i].week < fromWeek ? week : withLoads(week, loads.map((kg) => (kg == null ? null : deloaded(kg, rules, 1))));
    const next = weeks[i].week < fromWeek ? week : shiftTo(week, percentOf(oneRepMax, pct, rules), grid(rules));
    loads = workLoads(next);
    return next;
  });
}

export interface WeekEdit {
  week: number;
  sets?: number;
  kg?: number | null;
  repsMin?: number | null;
  repsMax?: number | null;
  rir?: number | null;
}

/** Peso mayor entre los sets de trabajo: el que se muestra y se edita. */
export function topLoad(sets: PlanSet[]): number | null {
  const loads = sets.filter(isWork).flatMap((s) => s.loadValue ?? []);
  return loads.length ? Math.max(...loads) : null;
}

/** Aplica un ajuste a una semana. El peso desplaza todos los sets de trabajo: conserva pirámides y back-offs. */
export function applyEdit(sets: PlanSet[], edit: WeekEdit): PlanSet[] {
  let out = sets;
  if (edit.sets != null) {
    let left = edit.sets;
    out = out.filter((s) => !isWork(s) || left-- > 0);
    const last = out.findLast(isWork) ?? { ...sets[sets.length - 1], setType: 'normal' };
    while (left-- > 0) out = [...out, { ...last }];
  }
  const top = topLoad(out);
  return out.map((s) => {
    if (!isWork(s)) return s;
    const next = { ...s };
    if (edit.kg !== undefined) next.loadValue = edit.kg == null || top == null ? edit.kg : s.loadValue == null ? null : Math.max(0, round(s.loadValue + edit.kg - top));
    if (edit.repsMin !== undefined) next.repsMin = edit.repsMin;
    if (edit.repsMax !== undefined) next.repsMax = edit.repsMax;
    if (edit.rir !== undefined && s.setType === 'normal') next.rir = edit.rir;
    return next;
  });
}

/** Resumen de una semana para la tabla de un ejercicio. */
export interface WeekShift {
  week: number;
  /** También las semanas siguientes. */
  onward: boolean;
  /** Diferencias: +2,5 kg, −1 rep, +1 set. */
  kg: number;
  reps: number;
  /** Cuánto más se mueven las máximas: ensancha o angosta el rango. */
  repsTop?: number;
  sets: number;
}

/** Suma lo mismo a una semana o a todas desde ella: el plan sigue su curso desde el nuevo punto. Las descargas conservan sus sets. */
export function shiftWeeks(sets: PlanSet[][], weeks: WeekRule[], { week, onward, ...by }: WeekShift): PlanSet[][] {
  return sets.map((own, i) => {
    if (weeks[i].week !== week && !(onward && weeks[i].week > week)) return own;
    const top = topLoad(own);
    const count = own.filter(isWork).length;
    const moved = applyEdit(own, {
      week,
      ...(by.kg && top != null && { kg: Math.max(0, round(top + by.kg)) }),
      ...(by.sets && (weeks[i].week === week || !weeks[i].deload) && { sets: Math.min(20, Math.max(1, count + by.sets)) }),
    });
    const wider = by.repsTop ?? 0;
    const reps = (n: number | null, add: number) => (n == null ? null : Math.max(1, n + add));
    const range = (s: PlanSet) => {
      const min = reps(s.repsMin, by.reps);
      const max = reps(s.repsMax, by.reps + wider);
      return { ...s, repsMin: min, repsMax: max == null || min == null ? max : Math.max(min, max) };
    };
    return by.reps || wider ? moved.map((s) => (isWork(s) ? range(s) : s)) : moved;
  });
}

/** Un set tal como se escribe; `kg` en lugar de `loadValue`, para que la app lo pase a la unidad del usuario. */
export type SetTarget = Omit<PlanSet, 'loadValue'> & { kg: number | null };
export const setTarget = ({ setType, loadValue, repsMin, repsMax, rir, durationSeconds, distanceMeters, customMetric }: PlanSet): SetTarget => ({ setType, kg: loadValue, repsMin, repsMax, rir, durationSeconds, distanceMeters, customMetric });

export type ClimbUnit = 'kg' | 'reps' | 'pct';
/** Qué sube de una semana de carga a la otra; `null` si el ejercicio no lleva peso ni reps. */
export function climbUnit(week: WeekRule, sets: PlanSet[], oneRepMax: number | null): ClimbUnit | null {
  const loaded = topLoad(sets) != null;
  if (loaded && week.pct != null && oneRepMax != null) return 'pct';
  if (loaded && week.rules.mode === 'weight') return 'kg';
  return sets.some((s) => isWork(s) && (s.repsMin || s.repsMax)) ? 'reps' : loaded ? 'kg' : null;
}

/** Todos los sets de un tipo de semana en un mesociclo. `week`: la primera de ese tipo que se puede cambiar; las demás siguen desde ahí. */
export interface KindEdit {
  week: number;
  /** También los mesociclos que siguen. */
  onward: boolean;
  /** `step`: lo que suma cada semana después de la primera. Sin él, conservan la diferencia que tenían. */
  kind: { sets: SetTarget[]; step?: Partial<Record<ClimbUnit, number>> };
}

/** Aplica a `own` lo que cambió de `from` a `to`, set por set. Si `own` es igual a `from`, queda `to`. Lo que `own` tiene distinto se conserva. */
function moveLike(own: PlanSet[], from: PlanSet[], to: PlanSet[]): PlanSet[] {
  if (own === from) return to;
  const move = (o: number | null, f: number | null, t: number | null, min: number) => (f === t ? o : o == null || f == null || t == null ? t : Math.max(min, round(o + t - f)));
  const shift = (o: PlanSet | undefined, f: PlanSet | undefined, t: PlanSet): PlanSet => {
    if (!o || !f) return t;
    const by = (key: 'loadValue' | 'repsMin' | 'repsMax' | 'rir' | 'durationSeconds' | 'distanceMeters' | 'customMetric', min = 0) => move(o[key], f[key], t[key], min);
    const [repsMin, repsMax, rir] = [by('repsMin', 1), by('repsMax', 1), by('rir')];
    return { setType: f.setType === t.setType ? o.setType : t.setType, loadValue: by('loadValue'), repsMin, repsMax: repsMin == null || repsMax == null ? repsMax : Math.max(repsMin, repsMax), rir: o.setType === 'normal' ? rir && Math.min(10, rir) : o.rir, durationSeconds: by('durationSeconds'), distanceMeters: by('distanceMeters'), customMetric: by('customMetric') };
  };
  const apply = (out: PlanSet[], inGroup: (s: PlanSet) => boolean, min: number): PlanSet[] => {
    const [mine, was, now] = [own, from, to].map((sets) => sets.filter(inGroup));
    // Un set agregado sigue al último que ya estaba.
    const moved = now.map((t, i) => shift(mine[Math.min(i, was.length - 1)] ?? mine.at(-1), was[i] ?? was.at(-1), t)).slice(0, Math.max(min, now.length + Math.min(0, mine.length - was.length)));
    // Los que `own` tiene de más se mueven como el último en común.
    const last = Math.min(was.length, now.length) - 1;
    const extra = mine.slice(was.length).map((s) => (last < 0 ? s : shift(s, was[last], now[last])));
    let n = 0;
    const placed = out.flatMap((s) => (inGroup(s) ? (moved[n++] ?? []) : s));
    const end = placed.findLastIndex(inGroup) + 1;
    return [...placed.slice(0, end), ...extra, ...placed.slice(end)];
  };
  const out = apply(apply(to, (s) => !isWork(s), 0), isWork, 1);
  return resize(out, Math.min(20, out.filter(isWork).length));
}

/** Suma `n` saltos a los sets de trabajo. */
function climbed(sets: PlanSet[], n: number, step: NonNullable<KindEdit['kind']['step']>, rules: Progression, { type, oneRepMax }: ExerciseInfo): PlanSet[] {
  const top = topLoad(sets);
  if (step.pct != null && oneRepMax != null && top != null) {
    const kg = snap(top + (oneRepMax * step.pct * n) / 100, plate(rules), rules);
    // Lo que se escribió en la primera semana entra seguro, aunque pida más que el 1RM guardado.
    return shiftTo(sets, step.pct ? kg : top).map((s, i) => fitReps(s, Math.max(oneRepMax, (sets[i].loadValue ?? 0) * (1 + ((sets[i].repsMax ?? 0) + (s.rir ?? 0)) / 30)), s.rir ?? 0));
  }
  const moved = step.kg != null && top != null ? shiftTo(sets, Math.max(0, round(top + direction(type) * step.kg * n))) : sets;
  const reps = (value: number | null) => value && Math.min(500, value + (step.reps ?? 0) * n);
  return moved.map((s) => (isWork(s) ? { ...s, repsMin: reps(s.repsMin), repsMax: reps(s.repsMax) } : s));
}

/** Tipo de Hevy y 1RM de un ejercicio. */
export interface ExerciseInfo {
  type: string | null;
  oneRepMax: number | null;
}

/** Cambia los sets de un tipo de semana. Las semanas de ese tipo anteriores a `week` no se tocan (RN-09). */
export function applyKind(plan: PlanSet[][], weeks: WeekRule[], { week, onward, kind: { sets, step } }: KindEdit, exercise: ExerciseInfo = { type: null, oneRepMax: null }): PlanSet[][] {
  const at = weeks.findIndex((w) => w.week === week);
  const first = weeks[at];
  if (!first?.kind) return plan;
  const from = plan[at];
  const to = sets.map(({ kg, ...s }, i): PlanSet => {
    const was = from[i]?.loadValue;
    // Una décima de libra: el peso solo se redondeó al ir y volver de la unidad del usuario.
    return { ...s, loadValue: kg != null && was != null && Math.abs(kg - was) < 0.025 ? was : kg };
  });
  // Un salto elegido antes de cambiar el modo del mesociclo es de otra unidad: no vale.
  const unit = climbUnit(first, to, exercise.oneRepMax);
  const climb = unit && step?.[unit] != null ? step : null;
  const heads = new Map<number, { sets: PlanSet[]; at: number }>();
  return plan.map((own, i) => {
    const { block, kind, rules, pct } = weeks[i];
    if (i < at || kind !== first.kind || (block !== first.block && !onward)) return own;
    const head = heads.get(block);
    // Un mesociclo que progresa de otra forma sigue con sus propios saltos.
    if (head && climb && rules.mode === first.rules.mode && (pct == null) === (first.pct == null)) return climbed(head.sets, i - head.at, climb, rules, exercise);
    const moved = moveLike(own, from, to);
    if (!head) heads.set(block, { sets: moved, at: i });
    return moved;
  });
}

/** Un cambio a mano sobre la propuesta, con el valor final de la semana. Con `onward`, las siguientes se mueven la misma diferencia. */
export interface PlanEdit {
  week: number;
  onward: boolean;
  kg?: number;
  /** Reps mínimas; el rango conserva su ancho. */
  reps?: number;
  /** Reps máximas; sin ella, el rango conserva su ancho. */
  repsMax?: number;
  sets?: number;
  rir?: number;
  /** Vuelve a la propuesta de DUTY; no se mira el resto. */
  reset?: boolean;
  /** Todos los sets de este tipo de semana, con `week` como la primera; no se mira el resto. */
  kind?: KindEdit['kind'];
}

/**
 * Aplica los cambios, en orden, sobre la propuesta. Se guarda el valor y no la diferencia: si las reglas cambian,
 * la semana editada conserva lo que el usuario escribió.
 */
export function applyPlanEdits(sets: PlanSet[][], weeks: WeekRule[], edits: PlanEdit[], exercise?: ExerciseInfo): PlanSet[][] {
  return edits.reduce((plan, { week, onward, kg, reps, repsMax, sets: count, rir, reset, kind }) => {
    const at = weeks.findIndex((w) => w.week === week);
    if (at < 0) return plan;
    if (reset) return plan.map((own, i) => (i === at || (onward && i > at) ? sets[i] : own));
    if (kind) return applyKind(plan, weeks, { week, onward, kind }, exercise);
    const now = summarize(plan[at]);
    const by = (to: number | undefined, from: number | null) => (to == null || from == null ? 0 : to - from);
    const dReps = by(reps, now.repsMin ?? now.repsMax);
    const repsTop = repsMax == null || now.repsMax == null ? 0 : repsMax - now.repsMax - dReps;
    const moved = shiftWeeks(plan, weeks, { week, onward, kg: by(kg, now.kg), reps: dReps, repsTop, sets: by(count, now.sets) });
    const dr = by(rir, now.rir);
    if (!dr) return moved;
    return moved.map((own, i) => (i === at || (onward && i > at && !weeks[i].deload) ? own.map((s) => (s.rir == null ? s : { ...s, rir: Math.min(10, Math.max(0, round(s.rir + dr))) })) : own));
  }, sets);
}

export function summarize(sets: PlanSet[]) {
  const work = sets.filter(isWork);
  const mins = work.flatMap((s) => s.repsMin ?? []);
  const maxs = work.flatMap((s) => s.repsMax ?? []);
  return {
    sets: work.length,
    kg: topLoad(sets),
    repsMin: mins.length ? Math.min(...mins) : null,
    repsMax: maxs.length ? Math.max(...maxs) : null,
    setReps: work.map((s) => ({ min: s.repsMin, max: s.repsMax })),
    rir: work.find((s) => s.rir != null)?.rir ?? null,
  };
}

/** Sets de trabajo por músculo principal, de mayor a menor. Suman el total: un set no se reparte entre músculos. */
export function setsByMuscle(exercises: { muscle: string | null; sets: { setType: string }[] }[]): { muscle: string; sets: number }[] {
  const count = new Map<string, number>();
  for (const e of exercises) {
    const muscle = e.muscle ?? 'other';
    const n = e.sets.filter(isWork).length;
    if (n) count.set(muscle, (count.get(muscle) ?? 0) + n);
  }
  return [...count].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle));
}

/**
 * La rutina original de un programa con el peso al que se llegó: el mejor enviado a Hevy fuera de las descargas.
 * Las semanas por % no cuentan: van con otras reps, y ese peso no serviría para las de la rutina.
 */
export function withReachedLoads(
  original: HevyRoutineRaw & { accessories?: number[] },
  sent: { rule: WeekRule; exercises: HevyExerciseBody[] }[],
  typeOf: (hevyTemplateId: string) => string | null,
): RawExercise[] {
  return (original.exercises ?? []).map((e, i) => {
    const type = typeOf(e.exercise_template_id!);
    const main = usesOneRepMax(type) && !original.accessories?.includes(i);
    const reached = sent
      .filter(({ rule, exercises }) => !rule.deload && !(main && rule.pct != null) && exercises[i]?.exercise_template_id === e.exercise_template_id)
      .flatMap(({ exercises }) => topLoad(setsFromHevy(exercises[i] as RawExercise)) ?? []);
    if (!reached.length) return e;
    const loads = shiftTo(setsFromHevy(e), direction(type) > 0 ? Math.max(...reached) : Math.min(...reached));
    return { ...e, sets: e.sets?.map((s, n) => ({ ...s, weight_kg: loads[n].loadValue })) };
  });
}

/** Kilos por reps de los sets de trabajo; un rango cuenta por su punto medio. Solo ejercicios donde el peso es toda la carga. */
export function tonnage(exercises: { type: string | null; sets: Pick<PlanSet, 'setType' | 'loadValue' | 'repsMin' | 'repsMax'>[] }[]): number {
  const kg = exercises
    .filter((e) => usesOneRepMax(e.type))
    .flatMap((e) => e.sets.filter(isWork))
    .reduce((sum, s) => sum + (s.loadValue ?? 0) * (((s.repsMin ?? s.repsMax ?? 0) + (s.repsMax ?? s.repsMin ?? 0)) / 2), 0);
  return Math.round(kg);
}

/**
 * % promedio del 1RM en los sets de trabajo de una semana; `null` si ningún ejercicio tiene 1RM y peso. Cada ejercicio
 * cuenta una vez, tenga los sets que tenga: así, cambiar la cantidad de sets no mueve el promedio.
 */
export function averagePct(exercises: { oneRepMax: number | null; sets: Pick<PlanSet, 'setType' | 'loadValue'>[] }[]): number | null {
  const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
  const pcts = exercises.flatMap(({ oneRepMax, sets }) => {
    const loads = sets.filter(isWork).flatMap((s) => s.loadValue || []);
    return oneRepMax && loads.length ? [(mean(loads) / oneRepMax) * 100] : [];
  });
  return pcts.length ? Math.round(mean(pcts) * 10) / 10 : null;
}

// ---------- Hevy ----------

/** Ejercicios como los recibe `PUT /v1/routines/{id}`. */
export interface HevyExerciseBody {
  exercise_template_id: string;
  superset_id: number | null;
  rest_seconds: number | null;
  pinned_notes: { content: string }[];
  sets: {
    type: string;
    weight_kg: number | null;
    reps: number | null;
    /** Se omite si no hay rango: Hevy documenta `null`, pero responde 400. */
    rep_range?: { start: number | null; end: number | null };
    distance_meters: number | null;
    duration_seconds: number | null;
    custom_metric: number | null;
  }[];
}

const userNotes = (e: RawExercise | undefined) => (e?.pinned_notes ?? []).map(({ content }) => ({ content }));

/** Una rutina leída de Hevy, en el formato de escritura. */
export const bodyFromHevy = (raw: HevyRoutineRaw): HevyExerciseBody[] =>
  (raw.exercises ?? []).map((e) => ({
    exercise_template_id: e.exercise_template_id!,
    superset_id: e.superset_id ?? null,
    rest_seconds: e.rest_seconds ?? null,
    pinned_notes: userNotes(e),
    sets: (e.sets ?? []).map((s) => ({
      type: s.type,
      weight_kg: s.weight_kg ?? null,
      reps: s.reps ?? null,
      ...((s.rep_range?.start != null || s.rep_range?.end != null) && { rep_range: { start: s.rep_range.start ?? null, end: s.rep_range.end ?? null } }),
      distance_meters: s.distance_meters ?? null,
      duration_seconds: s.duration_seconds ?? null,
      custom_metric: s.custom_metric ?? null,
    })),
  }));

export interface PlannedExerciseData {
  hevyTemplateId: string;
  supersetId: number | null;
  restSeconds: number | null;
  sets: PlanSet[];
}

/** Una semana del plan, en el formato de escritura. El RIR se queda en DUTY: Hevy no lo tiene (RN-27). */
export function bodyFromPlan(exercises: PlannedExerciseData[], remote: HevyRoutineRaw): HevyExerciseBody[] {
  const pending = [...(remote.exercises ?? [])];
  return exercises.map((e) => {
    // Las notas se toman de lo que hay ahora en Hevy: el usuario pudo cambiarlas. Un ejercicio puede repetirse.
    const at = pending.findIndex((r) => r.exercise_template_id === e.hevyTemplateId);
    const current = at < 0 ? undefined : pending.splice(at, 1)[0];
    return {
      exercise_template_id: e.hevyTemplateId,
      superset_id: e.supersetId,
      rest_seconds: e.restSeconds,
      pinned_notes: userNotes(current),
      sets: e.sets.map((s) => ({
        type: s.setType,
        weight_kg: s.loadValue,
        reps: s.repsMin === s.repsMax ? s.repsMin : null,
        ...(s.repsMin !== s.repsMax && { rep_range: { start: s.repsMin, end: s.repsMax } }),
        distance_meters: s.distanceMeters,
        duration_seconds: s.durationSeconds,
        custom_metric: s.customMetric,
      })),
    };
  });
}

/** ¿Cambió la prescripción? Las notas no cuentan: se conservan siempre. */
export function samePrescription(a: HevyExerciseBody[], b: HevyExerciseBody[]): boolean {
  const key = (list: HevyExerciseBody[]) =>
    JSON.stringify(
      list.map((e) => [e.exercise_template_id, e.superset_id, e.rest_seconds, e.sets.map((s) => [s.type, s.weight_kg, s.reps, s.rep_range?.start, s.rep_range?.end, s.distance_meters, s.duration_seconds, s.custom_metric])]),
    );
  return key(a) === key(b);
}
