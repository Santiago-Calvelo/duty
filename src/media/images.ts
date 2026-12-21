import { PixelRatio, type ImageSourcePropType } from 'react-native';

/** Variantes WebP del kit (q92): ancho nativo en px → fuente. Los PNG maestros no se empaquetan. */
export type ImageSet = readonly (readonly [width: number, source: ImageSourcePropType])[];

// Metro exige require estático por variante.
export const orcaProgramHero: ImageSet = [
  [512, require('../../duty-assets/images/webp/orca-program-hero-512.webp')],
  [1024, require('../../duty-assets/images/webp/orca-program-hero-1024.webp')],
  [1536, require('../../duty-assets/images/webp/orca-program-hero-1536.webp')],
];

/** Luz volumétrica difusa (rayos suaves, sin cáusticas): fondo de Inicio. */
export const oceanHomeRays: ImageSet = [
  [512, require('../../duty-assets/images/webp/ocean-home-rays-512.webp')],
  [1024, require('../../duty-assets/images/webp/ocean-home-rays-1024.webp')],
  [1536, require('../../duty-assets/images/webp/ocean-home-rays-1536.webp')],
];

/** Textura de agua con cáusticas: fondo de las pantallas de detalle. */
export const oceanHeader: ImageSet = [
  [512, require('../../duty-assets/images/webp/ocean-header-512.webp')],
  [1024, require('../../duty-assets/images/webp/ocean-header-1024.webp')],
  [1536, require('../../duty-assets/images/webp/ocean-header-1536.webp')],
];

/** La variante más pequeña que cubre el ancho lógico × densidad; nunca amplía más allá de la mayor. */
export function pickImage(set: ImageSet, logicalWidth: number): ImageSourcePropType {
  const needed = logicalWidth * PixelRatio.get();
  return (set.find(([w]) => w >= needed) ?? set[set.length - 1])[1];
}
