/** Verifica contraste WCAG de los pares de color usados, en modo oscuro y claro. Uso: node scripts/check-contrast.mjs */
import { abyssColors, surfaceColors } from '../src/theme/colors.ts';
import { abyssTones, surfaceTones } from '../src/theme/surfaces.ts';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (v) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const lum = (h) => {
  const [r, g, b] = rgb(h).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** Compone un rgba() sobre un hex opaco. */
const over = (rgba, base) => {
  const [r, g, b, a = 1] = rgba.match(/[\d.]+/g).map(Number);
  const [br, bg, bb] = rgb(base);
  return hex([a * r + (1 - a) * br, a * g + (1 - a) * bg, a * b + (1 - a) * bb]);
};

// Peor caso del fondo bajo las superficies translúcidas: zona clara de la foto (Abyss) /
// zona más saturada de la foto bajo las primeras tarjetas (Surface).
const SCHEMES = [
  { name: 'Abyss', c: abyssColors, tones: abyssTones, worstBase: '#2A5A66' },
  { name: 'Surface', c: surfaceColors, tones: surfaceTones, worstBase: '#6FC9D5' },
];

let fail = 0;
const check = (scheme, fg, bg, min, label) => {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(`${ok ? 'OK  ' : 'FALLA'} [${scheme}] ${r.toFixed(2).padStart(5)}:1 (mín ${min})  ${label}`);
};

for (const { name, c, tones, worstBase } of SCHEMES) {
  // Fondos de texto: planos del tema + ambos extremos de cada tono sobre el peor caso.
  const raised = tones.raised.fill.map((f) => over(f, worstBase));
  const active = tones.active.fill.map((f) => over(f, worstBase));
  const control = tones.control.fill.map((f) => over(f, worstBase));
  const inset = tones.inset.fill.flatMap((f) => raised.map((r) => over(f, r)));
  const backgrounds = [
    ['lienzo', c.background],
    ['superficie', c.surface],
    ['interactiva', c.surfaceInteractive],
    ['elevada (peor caso)', ...raised],
    ['activa (peor caso)', ...active],
    ['control (peor caso)', ...control],
    ['hundida (peor caso)', ...inset],
  ];
  const text = ['textPrimary', 'textMuted', 'primary', 'success', 'inProgress', 'planned'];
  for (const [bgName, ...list] of backgrounds) {
    for (const fg of text) for (const bg of list) check(name, c[fg], bg, 4.5, `${fg} / ${bgName}`);
  }
  for (const fg of ['warning', 'error']) check(name, c[fg], c.surface, 4.5, `${fg} / superficie`);
  check(name, c.textOnPrimary, c.primary, 4.5, 'texto sobre botón primario');
  // Segmento seleccionado: el texto ocupa el tramo central del degradado; se evalúa el punto medio.
  const sel = tones.selected.fill.map((f) => rgb(over(f, worstBase)));
  check(name, c.textOnPrimary, hex(sel[0].map((v, i) => (v + sel[1][i]) / 2)), name === 'Surface' ? 3 : 4.5, 'texto sobre segmento seleccionado (punto medio)' + (name === 'Surface' ? ' [turquesa de la referencia, decisión del usuario; bajo AA 4,5]' : ''));
  check(name, c.playIcon, c.playFill.startsWith('#') ? c.playFill : over(c.playFill, c.surface), 3, 'icono play / círculo (no texto)');
  // No texto (iconos, controles, series): 3:1
  for (const [fg, bg, label] of [
    ['highlight', 'surface', 'icono destacado / superficie'],
    ['textMuted', 'surface', 'icono atenuado / superficie'],
    ['borderStrong', 'surface', 'borde de control / superficie'],
    ['chartPlanned', 'surface', 'barra planificada / superficie'],
    ['primary', 'background', 'indicador activo / lienzo'],
  ]) check(name, c[fg], c[bg], 3, `${label} (no texto)`);
  check(name, c.border, c.surface, 1.2, 'borde decorativo / superficie (no esencial)');
}

// Texto sobre la fotografía de la tarjeta del programa (zona izquierda, sin ningún filtro encima).
check('ambos', abyssColors.photoText, '#12495A', 4.5, 'texto sobre foto (zona del texto)');
check('ambos', abyssColors.photoTextMuted, '#12495A', 4.5, 'texto atenuado sobre foto (zona del texto)');

process.exitCode = fail ? 1 : 0;
