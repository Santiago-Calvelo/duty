import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, maxContentWidth, screenInset, spacing } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Cabecera a sangre (se pinta detrás del contenido y bajo la barra de estado). */
  header?: ReactNode;
  /** Si la barra inferior no ocupa el borde (pantallas de detalle), añade el inset inferior. */
  includeBottomInset?: boolean;
}

/**
 * Contenedor de pantalla: scroll vertical, márgenes seguros y ancho máximo centrado.
 * No dibuja marcos de dispositivo ni barras de estado simuladas.
 */
export function Screen({ children, header, includeBottomInset = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <ScrollView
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { alignItems: 'center' },
  column: { width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.md },
});
