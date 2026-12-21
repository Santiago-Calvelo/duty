import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { useTheme } from '@/theme';

/** Destino del deep link / redirección del backend tras autorizar en Hevy: `duty://auth?code=…`. */
export default function AuthCallback() {
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();
  const { completeLogin, failLogin, status } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();

  useEffect(() => {
    if (status === 'signedIn') return router.replace('/');
    if (code) {
      // Si el canje falla se vuelve al login, donde el error queda visible.
      completeLogin(code).then((ok) => ok || router.replace('/login'));
      return;
    }
    if (error) failLogin(error);
    router.replace('/login');
  }, [code, error, status, completeLogin, failLogin, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}
