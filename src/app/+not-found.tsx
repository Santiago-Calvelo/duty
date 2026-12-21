import { Stack, useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';

export default function NotFound() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: 'Pantalla no encontrada' }} />
      <Screen>
        <UnavailableState
          icon="info"
          title="Pantalla no encontrada"
          message="La dirección que abriste no existe en Duty."
          action={<Button label="Ir al inicio" onPress={() => router.replace('/')} />}
        />
      </Screen>
    </>
  );
}
