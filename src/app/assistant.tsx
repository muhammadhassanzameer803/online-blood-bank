import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, Text, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Mark } from '@/components/Logo';
import { Body, Button, Icon, IconButton, Row, Screen, Small, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { patientsFor } from '@/lib/blood';
import { useUser } from '@/lib/session';
import { color, font } from '@/lib/theme';

type Turn = { id: number; role: 'user' | 'assistant'; text: string; ai?: boolean; failed?: boolean };

function Dot({ index }: { index: number }) {
  const still = useReducedMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    if (!still) up.value = withDelay(index * 140, withRepeat(withSequence(withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 300 }), withTiming(0, { duration: 260 })), -1));
  }, [still, up, index]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * up.value }], opacity: 0.45 + 0.55 * up.value }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.brand }, style]} />;
}

export default function Assistant() {
  const user = useUser();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const next = useRef(0);
  const ideas = ['Can I donate blood?', `Who can I help with ${user.bloodGroup}?`, 'What should I eat before donating?', 'Main dobara khoon kab de sakta hoon?'];

  const ask = async (question: string) => {
    const said = question.trim();
    if (!said || busy) return;
    const history = turns.filter((t) => !t.failed).slice(-6).map(({ role, text: words }) => ({ role, text: words }));
    setTurns((old) => [...old, { id: next.current++, role: 'user', text: said }]);
    setText('');
    setBusy(true);
    try {
      const { answer, ai } = await api<{ answer: string; ai: boolean }>('POST', '/assistant/ask', { question: said, history });
      setTurns((old) => [...old, { id: next.current++, role: 'assistant', text: answer, ai }]);
    } catch (error) {
      setTurns((old) => [...old, { id: next.current++, role: 'assistant', text: (error as Error).message, failed: true }]);
    } finally { setBusy(false); }
  };

  return (
    <Screen title="Helper" back scroll={false} right={turns.length ? <IconButton icon="edit" label="Start again" onPress={() => setTurns([])} /> : undefined}
      footer={<><Row style={{ alignItems: 'flex-end' }}>
        <TextInput aria-label="Your question" placeholder="Ask about donating blood" placeholderTextColor={color.muted} value={text} onChangeText={setText} multiline maxLength={500}
          onKeyPress={(e) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !(e.nativeEvent as unknown as KeyboardEvent).shiftKey) { e.preventDefault(); ask(text); } }}
          style={{ flex: 1, minWidth: 0, minHeight: 50, maxHeight: 130, borderRadius: 16, borderWidth: 1.5, borderColor: color.field, paddingHorizontal: 15, paddingVertical: 13, fontFamily: font.medium, fontSize: 16, color: color.ink }} />
        <Pressable role="button" aria-label="Send" disabled={!text.trim() || busy} onPress={() => ask(text)} style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center', opacity: text.trim() && !busy ? 1 : 0.4 }}><Icon name="send" tint={color.white} /></Pressable>
      </Row><Small center style={{ fontSize: 13 }}>General advice only. In an emergency call 1122.</Small></>}>
      {!turns.length ? <View style={{ flex: 1, justifyContent: 'center', width: '100%', maxWidth: 520, alignSelf: 'center', padding: 20, gap: 14 }}>
        <Animated.View entering={FadeInDown.duration(360)} style={{ gap: 10, alignItems: 'center' }}><Mark size={68} /><Title center>What would you like to know?</Title>
          <Body center>{`Ask in English, Urdu or Roman Urdu. Your ${user.bloodGroup} can help ${patientsFor(user.bloodGroup).length} of the 8 blood groups.`}</Body></Animated.View>
        {ideas.map((idea, i) => <Animated.View key={idea} entering={FadeInDown.duration(320).delay(120 + i * 60)}><Pressable role="button" aria-label={idea} onPress={() => ask(idea)} style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 15, color: color.ink }}>{idea}</Text><Icon name="arrow-up-right" size={18} tint={color.brand} /></Pressable></Animated.View>)}
      </View>
        : <FlatList inverted data={[...turns].reverse()} keyExtractor={(t) => String(t.id)} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' }}
          ListHeaderComponent={busy ? <View role="status" aria-label="The helper is writing" style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 6, backgroundColor: color.card, borderRadius: 18, borderBottomLeftRadius: 5, borderWidth: 1, borderColor: color.line, paddingHorizontal: 18, paddingVertical: 18, marginTop: 12 }}>{[0, 1, 2].map((i) => <Dot key={i} index={i} />)}</View> : undefined}
          renderItem={({ item: t }) => {
            const mine = t.role === 'user';
            return <Animated.View entering={FadeInDown.duration(260)} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', gap: 4 }}>
              <View style={{ backgroundColor: mine ? color.ink : t.failed ? color.brandSoft : color.card, borderRadius: 18, borderBottomRightRadius: mine ? 5 : 18, borderBottomLeftRadius: mine ? 18 : 5, paddingVertical: 11, paddingHorizontal: 15, borderWidth: mine ? 0 : 1, borderColor: t.failed ? color.blush : color.line }}>
                <Text selectable style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: mine ? color.white : color.ink }}>{t.text}</Text></View>
              {!mine && !t.failed && <Small style={{ fontSize: 13, marginLeft: 4 }}>{t.ai ? 'Written by AI (Claude). It can be wrong.' : 'From the BloodConnect guide'}</Small>}
            </Animated.View>;
          }} />}
      {turns.length > 0 && !busy && <View style={{ alignItems: 'center', paddingBottom: 8 }}><Button small kind="plain" icon="droplet" label="Ask for blood" onPress={() => router.push('/request/new')} /></View>}
    </Screen>
  );
}
