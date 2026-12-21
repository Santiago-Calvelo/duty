/** Verifica contraste WCAG de los pares de color usados. Uso: node scripts/check-contrast.mjs */
import { colors } from '../src/theme/colors.ts';
import { surfaceTones } from '../src/theme/surfaces.ts';

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Peor caso de las superficies translúcidas: el extremo más claro de cada relleno sobre una zona
// clara del fondo fotográfico (≈ #2A5A66, con margen; el texto de las tarjetas queda más abajo, donde la foto ya se disolvió).
const over = (rgba, base) => {
  const [r, g, b, a] = rgba.match(/[\d.]+/g).map(Number);
  const mix = (c, i) => Math.round(a * c + (1 - a) * parseInt(base.slice(1 + i * 2, 3 + i * 2), 16));
  return '#' + [mix(r, 0), mix(g, 1), mix(b, 2)].map((v) => v.toString(16).padStart(2, '0')).join('');
};
colors.raisedWorst = over(surfaceTones.raised.fill[0], '#2A5A66');
colors.activeWorst = over(surfaceTones.active.fill[0], '#2A5A66');

// [primer plano, fondo, mínimo, descripción]
const pairs = [
  ['textPrimary', 'background', 4.5, 'texto principal / lienzo'],
  ['textPrimary', 'surface', 4.5, 'texto principal / superficie'],
  ['textPrimary', 'surfaceInteractive', 4.5, 'texto principal / interactiva'],
  ['textPrimary', 'surfaceRaised', 4.5, 'texto principal / elevada'],
  ['textMuted', 'background', 4.5, 'texto atenuado / lienzo'],
  ['textMuted', 'surface', 4.5, 'texto atenuado / superficie'],
  ['textMuted', 'surfaceInteractive', 4.5, 'texto atenuado / interactiva'],
  ['textMuted', 'backgroundDeep', 4.5, 'texto atenuado / fila profunda'],
  ['primary', 'surface', 4.5, 'primario (texto) / superficie'],
  ['primary', 'backgroundDeep', 4.5, 'primario (texto) / fila profunda'],
  ['textOnPrimary', 'primary', 4.5, 'texto sobre botón primario'],
  ['highlight', 'surface', 4.5, 'glacial cyan / superficie'],
  ['success', 'backgroundDeep', 4.5, 'éxito (texto) / fila profunda'],
  ['inProgress', 'surface', 4.5, 'en curso / superficie'],
  ['planned', 'backgroundDeep', 4.5, 'planificado / fila profunda'],
  ['warning', 'surface', 4.5, 'advertencia / superficie'],
  ['error', 'surface', 4.5, 'error / superficie'],
  ['textPrimary', 'raisedWorst', 4.5, 'texto principal / superficie elevada sobre la zona más clara'],
  ['textMuted', 'raisedWorst', 4.5, 'texto atenuado / superficie elevada sobre la zona más clara'],
  ['primary', 'raisedWorst', 4.5, 'primario (texto) / superficie elevada sobre la zona más clara'],
  ['textPrimary', 'activeWorst', 4.5, 'texto principal / superficie activa sobre la zona más clara'],
  ['textMuted', 'activeWorst', 4.5, 'texto atenuado / superficie activa sobre la zona más clara'],
  ['border', 'surface', 1.2, 'borde decorativo / superficie (no esencial)'],
  ['borderStrong', 'surface', 3, 'borde de control / superficie (no texto)'],
  ['chartPlanned', 'surface', 3, 'barra planificada / superficie (no texto)'],
  ['primary', 'background', 3, 'indicador activo / lienzo (no texto)'],
  ['textMuted', 'surface', 3, 'icono atenuado / superficie (no texto)'],
];
let fail = 0;
for (const [fg, bg, min, label] of pairs) {
  const r = ratio(colors[fg], colors[bg]);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(`${ok ? 'OK  ' : 'FALLA'} ${r.toFixed(2).padStart(5)}:1 (mín ${min})  ${label}`);
}
process.exitCode = fail ? 1 : 0;
