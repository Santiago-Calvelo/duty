import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/brand/ambient-background';
import { DutyLogo } from '@/components/brand/duty-logo';
import { FLOOR, SeaFloor } from '@/components/brand/sea-floor';
import { Icon } from '@/components/icons/icon';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/auth/auth-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { oceanHomeDepthSurface, oceanHomeRays, oceanHomeRaysSurface, pickImage } from '@/media/images';
import { createStyles, maxContentWidth, motion, screenInset, spacing, useTheme } from '@/theme';

const ERRORS = {
  denied: 'You cancelled the access. Duty needs to connect with Hevy to sync your workouts.',
  failed: 'We could not complete the connection with Hevy. Check your connection and try again.',
} as const;

/** Entrada por opacidad y un leve ascenso, escalonada. Con “reducir movimiento” aparece sin animar. */
function Rise({ delay = 0, children }: { delay?: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    // La preferencia llega después del primer render y corta la animación: sin esto el contenido queda invisible.
    if (reduced) return v.setValue(1);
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
        maxHeight={surface ? undefined : height * (1 - FLOOR)}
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
                Silent strength. Deep focus.{"\n"}Technical precision.
              </AppText>
            </Rise>
          </View>

          <Rise delay={160}>
            <Surface style={styles.panel}>
              <AppText variant="section" accessibilityRole="header">
                Connect your Hevy account
              </AppText>
              <AppText variant="body" color="textMuted">
                Sync your workouts and take your training to the next level.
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
                label="Continue with Hevy"
                icon="link"
                loading={busy}
                onPress={signIn}
                accessibilityHint="Opens Hevy to authorize access"
              />
            </Surface>
            <AppText variant="secondary" color="textMuted" style={styles.note}>
              Hevy will open so you can authorize access. Duty never sees your password. Permissions: read and create workouts and routines, read exercises and your profile.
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
  // Marca y panel forman un bloque centrado: el panel queda justo bajo el logo, sin separación grande.
  column: { flex: 1, width: '100%', maxWidth: maxContentWidth, paddingHorizontal: screenInset, gap: spacing.xl, justifyContent: 'center' },
  brand: { alignItems: 'center', gap: spacing.md },
  tagline: { textAlign: 'center' },
  panel: { gap: spacing.sm },
  note: { textAlign: 'center', marginTop: spacing.sm },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  errorText: { flex: 1, color: t.colors.error },
}));
