import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'duty.session';

// shortcut: en web el token vive en localStorage (sin almacén seguro); aceptable para desarrollo y la demo web.
const web = Platform.OS === 'web';

export const loadToken = async (): Promise<string | null> => (web ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));

export async function saveToken(token: string) {
  if (web) localStorage.setItem(KEY, token);
  else await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken() {
  if (web) localStorage.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}
