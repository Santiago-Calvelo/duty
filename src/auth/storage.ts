import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { WeightUnit } from '@/domain/units';

const TOKEN_KEY = 'duty.session';
const PROFILE_KEY = 'duty.profile';

/** Datos públicos de la cuenta de Hevy, guardados para mostrarlos sin conexión. */
export interface Profile {
  username: string;
  profilePicUrl: string | null;
  /** Falta en los perfiles guardados por versiones anteriores. */
  weightUnit?: WeightUnit;
}

// shortcut: en web los valores viven en localStorage (sin almacén seguro); aceptable para desarrollo y la demo web.
const web = Platform.OS === 'web';

const read = async (key: string): Promise<string | null> => (web ? localStorage.getItem(key) : SecureStore.getItemAsync(key));

async function write(key: string, value: string) {
  if (web) localStorage.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}

async function remove(key: string) {
  if (web) localStorage.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}

export const loadToken = () => read(TOKEN_KEY);
export const saveToken = (token: string) => write(TOKEN_KEY, token);

export async function loadProfile(): Promise<Profile | null> {
  try {
    const raw = await read(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}
export const saveProfile = (profile: Profile) => write(PROFILE_KEY, JSON.stringify(profile));

/** Cierra la sesión local: borra el token y el perfil guardados. */
export async function clearSession() {
  await Promise.all([remove(TOKEN_KEY), remove(PROFILE_KEY)]);
}
