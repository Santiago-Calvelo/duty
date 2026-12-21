import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Image, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/brand/ambient-background';
import { DepthGauge } from '@/components/brand/depth-gauge';
import { DutyLogo } from '@/components/brand/duty-logo';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/auth/auth-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { oceanHomeDepthSurface, oceanHomeRays, oceanHomeRaysSurface, orcaProgramHero, pickImage } from '@/media/images';
import { createStyles, maxContentWidth, motion, radius, screenInset, spacing, useTheme } from '@/theme';

const HERO_HEIGHT = 288;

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
  const { colors, edge, scheme } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const surface = scheme === 'surface';
  const [scrollY] = useState(() => new Animated.Value(0));

  return (
    <View style={styles.root}>
      <AmbientBackground
        photo={pickImage(surface ? oceanHomeRaysSurface : oceanHomeRays, width)}
        scrollY={scrollY}
        overlay={surface ? pickImage(oceanHomeDepthSurface, width) : undefined}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.column}>
          <Rise>
            {/* La firma no tiene variante para fondo claro: en Surface se usa el logo apilado teal. */}
            <DutyLogo layout={surface ? 'stacked' : 'signature'} width={208} />
          </Rise>

          <Rise delay={80}>
            <View style={[styles.hero, edge('raised')]}>
              {/* width/height explícitos: en web, sin ellos Image toma el tamaño intrínseco del bitmap. */}
              <Image source={pickImage(orcaProgramHero, Math.min(width, maxContentWidth))} style={styles.heroImage} resizeMode="cover" accessibilityIgnoresInvertColors aria-hidden />
              <View style={styles.gauge}>
                <DepthGauge height={HERO_HEIGHT - spacing.xl} color={colors.photoText} />
              </View>
              <View style={styles.heroText}>
                <AppText variant="secondary" style={{ color: colors.photoTextMuted }}>
                  Planificación de entrenamiento
                </AppText>
                <AppText variant="screenTitle" accessibilityRole="header" style={{ color: colors.photoText }}>
                  Fuerza silenciosa.
                </AppText>
              </View>
            </View>
          </Rise>

          <Rise delay={160}>
            <Surface style={styles.panel}>
              <AppText variant="section">Conecta tu cuenta de Hevy</AppText>
              <AppText variant="body" color="textMuted">
                Duty planifica tus mesociclos y se sincroniza con los entrenamientos y rutinas que ya tienes en Hevy.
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
              <AppText variant="secondary" color="textMuted">
                Se abrirá Hevy para que autorices el acceso. Duty nunca ve tu contraseña. Permisos: leer y crear entrenamientos y rutinas, leer ejercicios y tu perfil.
              </AppText>
            </Surface>
          </Rise>
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  content: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.xl },
  hero: {
    height: HERO_HEIGHT,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    backgroundColor: '#02090E',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroImage: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  gauge: { position: 'absolute', top: spacing.md, left: spacing.md },
  heroText: { padding: spacing.md, paddingLeft: spacing.md + 40, gap: 2 },
  panel: { gap: spacing.sm },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  errorText: { flex: 1, color: t.colors.error },
}));
