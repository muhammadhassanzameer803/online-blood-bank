import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogoLanding, Logo } from '@/components/Logo';
import { Body, Button, Display, Rise, Row, Strong } from '@/components/ui';
import { color } from '@/lib/theme';
import { isWanted } from '@/lib/wanted';

export default function Welcome() {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.brand }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: inset.top + 22, paddingBottom: inset.bottom + 26 }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, width: '100%', maxWidth: 460, justifyContent: 'space-between', gap: 28 }}>
        <Logo light />
        <View style={{ alignItems: 'center', paddingVertical: 12 }}><LogoLanding size={210} /></View>
        <View style={{ gap: 12 }}>
          <Rise index={3}><Display tint={color.white}>The right blood, from someone nearby.</Display></Rise>
          <Rise index={5}><Body tint={color.white} style={{ fontSize: 17, lineHeight: 25 }}>{isWanted() ? 'Someone shared a blood request with you. Sign in or create an account to see it and offer to help.' : 'Ask for blood when someone needs it, or answer a request close to you. Free, and phone numbers stay private until you both agree.'}</Body></Rise>
          <Rise index={7} style={{ gap: 10, marginTop: 14 }}>
            <Button label="Create an account" kind="dark" onPress={() => router.push('/register')} />
            <Button label="Sign in" kind="plain" onPress={() => router.push('/login')} />
            <Row style={{ justifyContent: 'center' }} gap={24}>
              {([['Who can donate?', '/guide'], ['Privacy', '/privacy']] as const).map(([label, href]) => <Pressable key={href} role="link" onPress={() => router.push(href)} style={{ paddingVertical: 12 }}><Strong tint={color.white} style={{ textDecorationLine: 'underline', fontSize: 15 }}>{label}</Strong></Pressable>)}
            </Row>
          </Rise>
        </View>
      </View>
    </ScrollView>
  );
}
