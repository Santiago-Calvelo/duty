import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDutyFonts } from '@/hooks/use-duty-fonts';
import { DutyThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** Tope para no retener la app si las fuentes tardan: después se usa la fuente del sistema. */
const FONT_TIMEOUT_MS = 2500;

export default function RootLayout() {
  return (
    <DutyThemeProvider>
      <RootNavigator />
    </DutyThemeProvider>
  );
}

function RootNavigator() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'surface' ? DefaultTheme : DarkTheme;
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.surface, border: colors.border, primary: colors.primary, text: colors.textPrimary },
  };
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
        <StatusBar style={scheme === 'surface' ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="programs/[programId]" />
          <Stack.Screen name="profile" />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
