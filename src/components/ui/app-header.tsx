import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { DutyLogo } from '@/components/brand/duty-logo';
import { minTouchTarget, spacing } from '@/theme';

import { AppText } from './app-text';
import { Avatar } from './avatar';
import { IconButton } from './icon-button';

export type AppHeaderProps =
  | { variant: 'brand'; onProfile?: () => void }
  | { variant: 'detail'; title: string; subtitle?: string; onBack: () => void };

/**
 * `brand`: logotipo horizontal y, si hay `onProfile`, acceso al perfil (Inicio).
 * `detail`: botón atrás, título y contexto del ciclo (pantallas de detalle apiladas).
 */
/** Acceso al perfil: la foto de la cuenta de Hevy; mientras no se conozca el perfil, el icono genérico. */
function ProfileButton({ onPress }: { onPress: () => void }) {
  const { profile } = useAuth();
  if (!profile) return <IconButton icon="profile" accessibilityLabel="Profile" onPress={onPress} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={onPress} hitSlop={4} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <Avatar username={profile.username} uri={profile.profilePicUrl} size={minTouchTarget} />
    </Pressable>
  );
}

export function AppHeader(props: AppHeaderProps) {
  if (props.variant === 'brand') {
    return (
      <View style={styles.brand} accessibilityRole="header">
        <DutyLogo layout="horizontal" width={150} />
        {props.onProfile ? <ProfileButton onPress={props.onProfile} /> : null}
      </View>
    );
  }
  return (
    <View style={styles.detail}>
      <IconButton icon="chevronLeft" accessibilityLabel="Back" onPress={props.onBack} />
      <View style={styles.titles}>
        <AppText variant="screenTitle" accessibilityRole="header">
          {props.title}
        </AppText>
        {props.subtitle ? (
          <AppText variant="body" color="textMuted">
            {props.subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs },
  detail: { gap: spacing.md, paddingBottom: spacing.xxs },
  titles: { gap: spacing.xxs, backgroundColor: 'transparent' },
});
