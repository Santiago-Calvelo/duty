/**
 * Genera los SVG de marca en assets/brand/ a partir de la geometría única de
 * src/components/brand/brand-paths.ts (misma fuente que usan los componentes).
 *
 * Uso: node scripts/generate-brand-assets.mjs   (Node >= 22.18 / 24: ejecuta .ts nativamente)
 *
 * Reglas: solo trazados vectoriales; sin <image>, sin base64, sin referencias externas,
 * sin filtros; con viewBox.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LOCKUP_STACKED,
  SYMBOL_PATHS,
  SYMBOL_VIEWBOX,
  WORDMARK_GAP,
  WORDMARK_LETTERS,
} from '../src/components/brand/brand-paths.ts';
import { palette } from '../src/theme/colors.ts';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'brand');
mkdirSync(outDir, { recursive: true });

const round = (n) => Math.round(n * 100) / 100;
const vb = SYMBOL_VIEWBOX;

/** Símbolo: contornos blancos y parches cian, tal como en el concepto aprobado. */
function symbolBody({ white, patch }) {
  return [
    `<path d="${SYMBOL_PATHS.finLine}" fill="${white}" fill-rule="evenodd"/>`,
    `<path d="${SYMBOL_PATHS.crescent}" fill="${white}" fill-rule="evenodd"/>`,
    `<path d="${SYMBOL_PATHS.eyePatch}" fill="${white}" fill-rule="evenodd"/>`,
    `<path d="${SYMBOL_PATHS.bellyPatch}" fill="${patch}" fill-rule="evenodd"/>`,
    `<path d="${SYMBOL_PATHS.flankPatch}" fill="${patch}" fill-rule="evenodd"/>`,
  ].join('');
}

const gradientDefs = (id) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="${palette.orcaWhite}"/><stop offset="1" stop-color="${palette.glacialCyan}"/>` +
  `</linearGradient></defs>`;

function wordmarkBody(fill) {
  let x = 0;
  return WORDMARK_LETTERS.map((l) => {
    const g = `<path transform="translate(${x} 0)" d="${l.d}" fill="${fill}" fill-rule="evenodd"/>`;
    x += l.width + WORDMARK_GAP;
    return g;
  }).join('');
}

const part = (p) => `translate(${round(p.x)} ${round(p.y)}) scale(${round(p.scale * 10000) / 10000})`;
const symbolAtOrigin = `translate(${-vb.x} ${-vb.y})`;

function svg(viewBox, title, content) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${title}">` +
    `<title>${title}</title>${content}</svg>\n`
  );
}

function lockup({ white, patch, defs = '' }) {
  const l = LOCKUP_STACKED;
  return svg(
    `0 0 ${round(l.width)} ${round(l.height)}`,
    'Duty',
    defs +
      `<g transform="${part(l.symbol)}"><g transform="${symbolAtOrigin}">${symbolBody({ white, patch })}</g></g>` +
      `<g transform="${part(l.wordmark)}">${wordmarkBody(white)}</g>`,
  );
}

const files = {};

// 1. Símbolo (color)
files['duty-symbol.svg'] = svg(
  `${vb.x} ${vb.y} ${vb.width} ${vb.height}`,
  'Duty — símbolo',
  gradientDefs('patch') + symbolBody({ white: palette.orcaWhite, patch: 'url(#patch)' }),
);

// 2. Logotipo principal (símbolo + wordmark), para fondos oscuros
files['duty-logo.svg'] = lockup({
  white: palette.orcaWhite,
  patch: 'url(#patch)',
  defs: gradientDefs('patch'),
});

// 3. Monocromo: tinta clara (fondos oscuros) y tinta oscura (fondos claros)
files['duty-logo-monochrome.svg'] = lockup({ white: palette.orcaWhite, patch: palette.orcaWhite });
files['duty-logo-monochrome-ink.svg'] = lockup({ white: palette.orcaBlack, patch: palette.orcaBlack });

// 4. Icono de app (1024, a sangre; el sistema aplica la máscara) y capas adaptativas
const iconBg =
  `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="${palette.deepOcean}"/><stop offset="1" stop-color="${palette.abyss}"/></linearGradient>` +
  `<linearGradient id="patch" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="${palette.orcaWhite}"/><stop offset="1" stop-color="${palette.glacialCyan}"/></linearGradient></defs>`;
function iconSymbol(width, { white, patch }) {
  const scale = width / vb.width;
  const h = vb.height * scale;
  const tx = (1024 - width) / 2;
  const ty = (1024 - h) / 2;
  return `<g transform="translate(${round(tx)} ${round(ty)}) scale(${round(scale * 10000) / 10000}) translate(${-vb.x} ${-vb.y})">${symbolBody({ white, patch })}</g>`;
}
files['duty-app-icon.svg'] = svg(
  '0 0 1024 1024',
  'Duty — icono de app',
  iconBg + `<rect width="1024" height="1024" fill="url(#bg)"/>` + iconSymbol(680, { white: palette.orcaWhite, patch: 'url(#patch)' }),
);
// Capa de primer plano adaptativa (zona segura ~66%)
files['duty-app-icon-foreground.svg'] = svg(
  '0 0 1024 1024',
  'Duty — icono adaptativo (primer plano)',
  iconBg + iconSymbol(560, { white: palette.orcaWhite, patch: 'url(#patch)' }),
);
files['duty-app-icon-monochrome.svg'] = svg(
  '0 0 1024 1024',
  'Duty — icono adaptativo (monocromo)',
  iconSymbol(560, { white: '#FFFFFF', patch: '#FFFFFF' }),
);

for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(outDir, name), content);
  console.log('escrito', name, `${(content.length / 1024).toFixed(1)} KB`);
}
