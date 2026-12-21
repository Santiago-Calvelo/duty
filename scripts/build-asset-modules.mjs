// Genera src/media/svg-sources.ts a partir de los SVG originales de duty-assets/ (fuente única).
// No redibuja ni modifica geometría: solo empaqueta el texto de cada SVG para renderizarlo con SvgXml.
// Uso: npm run assets:build
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const KIT = 'duty-assets';
const DIRS = ['brand', 'icons', 'ambient'];
const entries = [];

for (const dir of DIRS) {
  for (const file of readdirSync(join(KIT, dir)).filter((f) => f.endsWith('.svg')).sort()) {
    const xml = readFileSync(join(KIT, dir, file), 'utf8').trim().replace(/ role="img" aria-label="[^"]*"/, '');
    const vb = xml.match(/viewBox="([\d.\s-]+)"/);
    if (!vb) throw new Error(`${dir}/${file}: sin viewBox`);
    const [, , w, h] = vb[1].trim().split(/\s+/).map(Number);
    entries.push(`  ${JSON.stringify(`${dir}/${basename(file, '.svg')}`)}: { width: ${w}, height: ${h}, xml: ${JSON.stringify(xml)} },`);
  }
}

mkdirSync('src/media', { recursive: true });
writeFileSync(
  'src/media/svg-sources.ts',
  `// GENERADO por scripts/build-asset-modules.mjs desde ${KIT}/. No editar a mano.\nexport const SVG = {\n${entries.join('\n')}\n} as const;\n\nexport type SvgKey = keyof typeof SVG;\n`,
);
console.log(`${entries.length} SVG empaquetados`);
