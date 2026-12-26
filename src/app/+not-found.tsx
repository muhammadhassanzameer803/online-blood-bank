import { router } from 'expo-router';
import { Button, Empty, Screen } from '@/components/ui';

export default function NotFound() {
  return <Screen><Empty icon="map" title="This page does not exist" text="The link may be old or mistyped." action={<Button label="Go home" onPress={() => router.replace('/')} />} /></Screen>;
}
