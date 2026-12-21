import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/brand/ambient-background';
import { DutyLogo } from '@/components/brand/duty-logo';
import { SeaFloor } from '@/components/brand/sea-floor';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/auth/auth-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { oceanHomeDepthSurface, oceanHomeRays, oceanHomeRaysSurface, pickImage } from '@/media/images';
import { createStyles, maxContentWidth, motion, screenInset, spacing, useTheme } from '@/theme';

const ERRORS = {
  denied: 'Cancelaste el acceso. Duty necesita conectarse con Hevy para sincronizar tus entrenamientos.',
  failed: 'No pudimos completar la conexión con Hevy. Revisa tu conexión e inténtalo de nuevo.',
} as const;

/** Entrada por opacidad y un leve ascenso, escalonada. Con “reducir movimiento” aparece sin animar. */
function Rise({ delay = 0, children }: { delay?: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) return;
    const anim = Animated.timing(v, { toValue: 1, duration: motion.navigation, delay, useNativeDriver: process.env.EXPO_OS !== 'web' });
    anim.start();
    return () => anim.stop();
  }, [reduced, v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return <Animated.View style={{ opacity: v, transform: [{ translateY }] }}>{children}</Animated.View>;
}

/** Acceso con Hevy (OAuth). La cuenta de Duty es la de Hevy: no hay formulario ni contraseña propia. */
export function LoginScreen() {
  const { signIn, busy, error } = useAuth();
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const surface = scheme === 'surface';
  const [scrollY] = useState(() => new Animated.Value(0));

  return (
    <View style={styles.root}>
      <AmbientBackground
        photo={pickImage(surface ? oceanHomeRaysSurface : oceanHomeRays, width)}
        scrollY={scrollY}
        overlay={surface ? pickImage(oceanHomeDepthSurface, width) : undefined}
      />
      {/* Suelo marino solo en Abyss; en Surface el agua clara ya ocupa el fondo. */}
      {surface ? null : <SeaFloor />}
      <ScrollView
        contentContainerStyle={[styles.content, { minHeight: height, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.column}>
          <View style={styles.brand}>
            <Rise>
              {/* La firma tiene variante para cada tema: el logo es el mismo en Abyss y Surface. */}
              <DutyLogo layout="signature" width={280} />
            </Rise>
            <Rise delay={80}>
              <AppText variant="body" color="textMuted" style={styles.tagline}>
                Fuerza silenciosa. Profundidad oceánica.{"\n"}Precisión técnica.
              </AppText>
            </Rise>
          </View>

          <Rise delay={160}>
            <Surface style={styles.panel}>
              <AppText variant="section" accessibilityRole="header">
                Conecta tu cuenta de Hevy
              </AppText>
              <AppText variant="body" color="textMuted">
                Sincroniza tus entrenamientos y lleva tu planificación al siguiente nivel.
              </AppText>
              {error ? (
                <View style={styles.error} accessibilityRole="alert">
                  <Icon name="info" size={18} color={colors.error} />
                  <AppText variant="secondary" style={styles.errorText}>
                    {ERRORS[error]}
                  </AppText>
                </View>
              ) : null}
              <Button
                label="Continuar con Hevy"
                icon="link"
                loading={busy}
                onPress={signIn}
                accessibilityHint="Abre Hevy para autorizar el acceso"
              />
            </Surface>
            <AppText variant="secondary" color="textMuted" style={styles.note}>
              Se abrirá Hevy para que autorices el acceso. Duty nunca ve tu contraseña. Permisos: leer y crear entrenamientos y rutinas, leer ejercicios y tu perfil.
            </AppText>
          </Rise>
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  content: { flexGrow: 1, alignItems: 'center' },
  // La marca ocupa el espacio libre (centrada, hacia el primer tercio) y el panel queda abajo.
  column: { flex: 1, width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.xl },
  brand: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingBottom: spacing.xl },
  tagline: { textAlign: 'center' },
  panel: { gap: spacing.sm },
  note: { textAlign: 'center', marginTop: spacing.sm },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  errorText: { flex: 1, color: t.colors.error },
}));
