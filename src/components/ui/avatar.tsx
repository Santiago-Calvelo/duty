import { useState } from 'react';
import { Image, View } from 'react-native';

import { borderWidth, createStyles } from '@/theme';

import { AppText } from './app-text';

export interface AvatarProps {
  username: string;
  /** Foto de la cuenta de Hevy; sin foto (o si no carga, p. ej. sin conexión) se muestra la inicial. */
  uri: string | null;
  size?: number;
}

export function Avatar({ username, uri, size = 64 }: AvatarProps) {
  const styles = useStyles();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 2 };
  return uri && !failed ? (
    <Image source={{ uri }} style={[styles.base, box]} onError={() => setFailed(true)} accessibilityLabel={`Profile photo of ${username}`} />
  ) : (
    <View style={[styles.base, styles.initial, box]} accessibilityLabel={`Profile of ${username}`}>
      <AppText variant="section" color="primary" aria-hidden>
        {username.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  base: { borderWidth: borderWidth.hairline, borderColor: t.colors.borderStrong },
  initial: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.controlFill },
}));
