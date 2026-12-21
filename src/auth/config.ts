/** Backend de Duty. En el emulador de Android, `localhost` es `http://10.0.2.2:3011`. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3011';
