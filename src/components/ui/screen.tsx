import type { ReactNode } from 'react';
import { useState } from 'react';
import { Animated, Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { oceanHeader, oceanHeaderSurface, oceanHomeDepthSurface, oceanHomeRays, oceanHomeRaysSurface, pickImage } from '@/media/images';
import { AmbientBackground } from '@/components/brand/ambient-background';
import { createStyles, maxContentWidth, screenInset, spacing, useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Cabecera a sangre (se pinta detrás del contenido y bajo la barra de estado). */
  header?: ReactNode;
  /** Si la barra inferior no ocupa el borde (pantallas de detalle), añade el inset inferior. */
  includeBottomInset?: boolean;
  /** Acción principal, fija abajo y siempre a la vista. */
  footer?: ReactNode;
  /** `rays`: luz difusa (Inicio). `caustics`: cáusticas (detalle y resto). Cada tema tiene su par de fotos. */
  backdrop?: 'rays' | 'caustics';
}

/**
 * Contenedor de pantalla: entorno submarino continuo de fondo (con parallax suave), scroll
 * vertical, márgenes seguros y ancho máximo centrado. No dibuja marcos de dispositivo ni barras de
 * estado simuladas.
 */
export function Screen({ children, header, footer, includeBottomInset = false, backdrop = 'caustics' }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const surface = useTheme().scheme === 'surface';
  const photos = backdrop === 'rays' ? (surface ? oceanHomeRaysSurface : oceanHomeRays) : surface ? oceanHeaderSurface : oceanHeader;
  const { width } = useWindowDimensions();
  const [scrollY] = useState(() => new Animated.Value(0));
  return (
    <View style={styles.root}>
      <AmbientBackground photo={pickImage(photos, width)} scrollY={scrollY} overlay={surface ? pickImage(oceanHomeDepthSurface, width) : undefined} />
      <Animated.ScrollView
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' })}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xl + (includeBottomInset && !footer ? insets.bottom : 0) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.column}>
          {header}
          {children}
        </View>
      </Animated.ScrollView>
      {/* Al desplazarse, tapa el contenido que pasa por debajo de la barra de estado. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.statusBar, { height: insets.top, opacity: scrollY.interpolate({ inputRange: [0, spacing.lg], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
      />
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.column}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  content: { alignItems: 'center' },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: t.colors.ambientBase },
  footer: { alignItems: 'center', paddingTop: spacing.sm, backgroundColor: t.colors.ambientBase },
  column: { width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.md },
}));
