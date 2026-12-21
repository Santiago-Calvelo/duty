import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDutyFonts } from '@/hooks/use-duty-fonts';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** Tope para no retener la app si las fuentes tardan: después se usa la fuente del sistema. */
const FONT_TIMEOUT_MS = 2500;

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    border: colors.border,
    primary: colors.primary,
    text: colors.textPrimary,
  },
};

export default function RootLayout() {
  const fontsReady = useDutyFonts();

  useEffect(() => {
    if (fontsReady) {
      SplashScreen.hideAsync();
      return;
    }
    const t = setTimeout(() => SplashScreen.hideAsync(), FONT_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [fontsReady]);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="programs/[programId]" />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
