import type { ReactNode } from 'react';
import { useState } from 'react';
import { Animated, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { oceanHeader, oceanHomeRays, pickImage } from '@/media/images';
import { AmbientBackground } from '@/components/brand/ambient-background';
import { colors, maxContentWidth, screenInset, spacing } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Cabecera a sangre (se pinta detrás del contenido y bajo la barra de estado). */
  header?: ReactNode;
  /** Si la barra inferior no ocupa el borde (pantallas de detalle), añade el inset inferior. */
  includeBottomInset?: boolean;
  /** `rays`: luz difusa (Inicio). `caustics`: textura de agua (detalle y resto). */
  backdrop?: 'rays' | 'caustics';
}

/**
 * Contenedor de pantalla: entorno submarino continuo de fondo (con parallax suave), scroll
 * vertical, márgenes seguros y ancho máximo centrado. No dibuja marcos de dispositivo ni barras de
 * estado simuladas.
 */
export function Screen({ children, header, includeBottomInset = false, backdrop = 'caustics' }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [scrollY] = useState(() => new Animated.Value(0));
  return (
    <View style={styles.root}>
      <AmbientBackground photo={pickImage(backdrop === 'rays' ? oceanHomeRays : oceanHeader, width)} scrollY={scrollY} />
      <Animated.ScrollView
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' })}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xl + (includeBottomInset ? insets.bottom : 0) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.column}>
          {header}
          {children}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.backgroundDeep },
  content: { alignItems: 'center' },
  column: { width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.md },
});
