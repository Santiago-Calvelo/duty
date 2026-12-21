import { Stack, useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { UnavailableState } from '@/components/ui/unavailable-state';

export default function NotFound() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: 'Screen not found' }} />
      <Screen>
        <UnavailableState
          icon="info"
          title="Screen not found"
          message="The address you opened does not exist in Duty."
          action={<Button label="Go to Home" onPress={() => router.replace('/')} />}
        />
      </Screen>
    </>
  );
}
