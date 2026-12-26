import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FeedbackProvider } from '@/components/Feedback';
import { Mark } from '@/components/Logo';
import { RecoveryCode } from '@/components/RecoveryCode';
import { Button, Empty } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';
import { color } from '@/lib/theme';
import { takeWanted } from '@/lib/wanted';

SplashScreen.preventAutoHideAsync();

function App() {
  const { user, offline, refresh, recoveryCode } = useSession();
  const [fonts, fontError] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Figtree_400Regular, Figtree_500Medium, Figtree_700Bold });
  const ready = (fonts || fontError) && (user !== undefined || offline);
  useEffect(() => { if (ready) SplashScreen.hide(); }, [ready]);

  // Someone who followed a shared link had to sign in first: take them to it now.
  const wasOut = useRef(false);
  useEffect(() => {
    if (user === null) wasOut.current = true;
    if (!user || recoveryCode) return;
    const link = takeWanted();
    if (link && wasOut.current) router.push(link as Href);
  }, [user, recoveryCode]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center' }}><Mark size={120} light /></View>;
  if (user === undefined) {
    return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: color.paper }}><Empty icon="wifi-off" title="You are offline" text="BloodConnect needs the internet to find people near you." action={<Button label="Try again" icon="refresh-cw" onPress={refresh} />} /></View>;
  }
  if (recoveryCode) return <RecoveryCode />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }}>
      <Stack.Protected guard={!!user} redirectTo="welcome">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="request/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="request/[id]" /><Stack.Screen name="donor/[id]" /><Stack.Screen name="chat/[id]" />
        <Stack.Screen name="history" /><Stack.Screen name="notifications" /><Stack.Screen name="settings" /><Stack.Screen name="assistant" />
      </Stack.Protected>
      <Stack.Protected guard={!user} redirectTo="(tabs)">
        <Stack.Screen name="welcome" /><Stack.Screen name="login" /><Stack.Screen name="register" /><Stack.Screen name="recover" />
      </Stack.Protected>
      <Stack.Screen name="guide" /><Stack.Screen name="privacy" />
    </Stack>
  );
}

export default function Root() {
  return <SafeAreaProvider><FeedbackProvider><SessionProvider><StatusBar style="auto" /><App /></SessionProvider></FeedbackProvider></SafeAreaProvider>;
}
