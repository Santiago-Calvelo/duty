import { useWindowDimensions } from 'react-native';

import { orcaProgramHero, pickImage } from '@/media/images';
import { maxContentWidth, screenInset } from '@/theme';

/** Foto del programa activo con la variante WebP que cubre el ancho real de la tarjeta × densidad. */
export function useProgramHeroImage() {
  const { width } = useWindowDimensions();
  return pickImage(orcaProgramHero, Math.min(width, maxContentWidth) - screenInset * 2);
}
