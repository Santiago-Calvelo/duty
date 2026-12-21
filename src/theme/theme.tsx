import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { abyssColors, surfaceColors, type ColorSet } from './colors';
import { abyssTones, edgesOf, focusEdges, surfaceTones, type SurfaceTone, type ToneSet } from './surfaces';

/** Los dos temas de Duty: Abyss (oscuro, identidad aprobada) y Surface (claro). */
export type Scheme = 'abyss' | 'surface';

export interface Theme {
  scheme: Scheme;
  colors: ColorSet;
  tones: ToneSet;
  /** Colores de borde por lado de un tono de superficie. */
  edge: (tone: SurfaceTone) => ViewStyle;
  /** Anillo de foco en los cuatro lados. */
  focus: ViewStyle;
}

function build(scheme: Scheme): Theme {
  const colors = scheme === 'surface' ? surfaceColors : abyssColors;
  const tones = scheme === 'surface' ? surfaceTones : abyssTones;
  return { scheme, colors, tones, edge: (tone) => edgesOf(tones[tone]), focus: focusEdges(colors.focusRing) };
}

const themes: Record<Scheme, Theme> = { abyss: build('abyss'), surface: build('surface') };

const ThemeContext = createContext<Theme>(themes.abyss);

/** Elección del usuario: seguir al sistema o fijar Surface (claro) / Abyss (oscuro). */
export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'duty.theme-preference';
const isPreference = (v: unknown): v is ThemePreference => v === 'system' || v === 'light' || v === 'dark';

const PreferenceContext = createContext<{ preference: ThemePreference; setPreference: (p: ThemePreference) => void }>({
  preference: 'system',
  setPreference: () => {},
});

/**
 * Tema activo según la preferencia (por defecto, la del sistema). La preferencia se guarda solo en el
 * dispositivo (AsyncStorage; localStorage en web): no hay cuenta ni backend.
 */
export function DutyThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => isPreference(v) && setPreferenceState(v))
      .catch(() => {}); // sin almacenamiento disponible: se queda en «sistema»
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {});
  }, []);

  const scheme: Scheme = preference === 'system' ? (system === 'light' ? 'surface' : 'abyss') : preference === 'light' ? 'surface' : 'abyss';
  const value = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);
  return (
    <PreferenceContext.Provider value={value}>
      <ThemeContext.Provider value={themes[scheme]}>{children}</ThemeContext.Provider>
    </PreferenceContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export const useThemePreference = () => useContext(PreferenceContext);

/** Estilos que dependen del tema: `const useStyles = createStyles((t) => ({...}))`, luego `useStyles()`. */
type StyleMap = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function createStyles<T extends StyleMap>(factory: (t: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)) as T, [theme]);
  };
}
