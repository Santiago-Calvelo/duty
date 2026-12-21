import { PixelRatio, type ImageSourcePropType } from 'react-native';

/** Variantes WebP del kit (q92): ancho nativo en px → fuente. Los PNG maestros no se empaquetan. */
export type ImageSet = readonly (readonly [width: number, source: ImageSourcePropType])[];

// Metro exige require estático por variante.
export const orcaProgramHero: ImageSet = [
  [450, require('../../duty-assets/images/webp/orca-card-450w.webp')],
  [900, require('../../duty-assets/images/webp/orca-card-900w.webp')],
  [1350, require('../../duty-assets/images/webp/orca-card-1350w.webp')],
  [1665, require('../../duty-assets/images/webp/orca-card-1665w.webp')],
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

/** Tema Surface: luz difusa sobre agua clara (banda superior de Inicio). */
export const oceanHomeRaysSurface: ImageSet = [
  [512, require('../../duty-assets/images/webp/ocean-home-rays-surface-512.webp')],
  [1024, require('../../duty-assets/images/webp/ocean-home-rays-surface-1024.webp')],
  [1536, require('../../duty-assets/images/webp/ocean-home-rays-surface-1536.webp')],
];

/** Tema Surface: fondo de profundidad 9:16 que se fusiona sobre la banda en todas las pantallas. Anchos 480/720/941. */
export const oceanHomeDepthSurface: ImageSet = [
  [480, require('../../duty-assets/images/webp/ocean-home-depth-surface-480.webp')],
  [720, require('../../duty-assets/images/webp/ocean-home-depth-surface-720.webp')],
  [941, require('../../duty-assets/images/webp/ocean-home-depth-surface-941.webp')],
];

/** Tema Surface: cáusticas sobre agua clara (fondo de detalle y resto). */
export const oceanHeaderSurface: ImageSet = [
  [512, require('../../duty-assets/images/webp/ocean-header-surface-512.webp')],
  [1024, require('../../duty-assets/images/webp/ocean-header-surface-1024.webp')],
  [1536, require('../../duty-assets/images/webp/ocean-header-surface-1536.webp')],
];

/** La variante más pequeña que cubre el ancho lógico × densidad; nunca amplía más allá de la mayor. */
export function pickImage(set: ImageSet, logicalWidth: number): ImageSourcePropType {
  const needed = logicalWidth * PixelRatio.get();
  return (set.find(([w]) => w >= needed) ?? set[set.length - 1])[1];
}
