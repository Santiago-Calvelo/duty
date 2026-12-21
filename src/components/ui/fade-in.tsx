import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { motion } from '@/theme';

/**
 * Aparición por opacidad al montarse (o al cambiar `transitionKey`). Respeta
 * “reducir movimiento”: en ese caso el contenido aparece sin animación.
 */
export function FadeIn({ children, transitionKey }: { children: ReactNode; transitionKey?: string }) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: motion.selection,
      useNativeDriver: process.env.EXPO_OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [transitionKey, reduced, opacity]);

  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}
