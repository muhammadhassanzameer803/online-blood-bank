import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useFeedback } from '@/components/Feedback';
import { Body, Icon, IconButton, Pending, Row, Screen, Small } from '@/components/ui';
import { api } from '@/lib/api';
import { call, clock, date } from '@/lib/format';
import { useSession } from '@/lib/session';
import { color, font } from '@/lib/theme';
import type { Message } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

type Thread = { id: number; requestId: number; hospital: string; personId: number; name: string; phone: string | null; canWrite: boolean; messages: Message[] };

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useLoad<Thread>(`/chats/${id}`, 4000);
  const { refreshCounts } = useSession();
  const { attempt, confirm } = useFeedback();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const latest = data?.messages.at(-1)?.id;
  useEffect(() => { if (data) refreshCounts(); }, [latest, !data, refreshCounts]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <Screen title="Chat" back><Pending error={error} retry={reload} /></Screen>;

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    // The text stays in the box until the server has it.
    if (await attempt(() => api('POST', `/chats/${id}`, { body }))) { setText(''); await reload(); }
    setSending(false);
  };
  const block = async () => { if (await confirm({ title: `Block ${data.name}?`, text: 'This conversation ends and you will no longer see each other. You can undo this in your profile settings.', yes: 'Block', danger: true })) await attempt(async () => { await api('POST', `/blocks/${data.personId}`); await reload(); }, 'Blocked'); };
  const messages = [...data.messages].reverse();

  return (
    <Screen title={data.name} back scroll={false} right={<Row gap={8}>{data.phone && <IconButton icon="phone" label={`Call ${data.name}`} onPress={() => call(data.phone!)} />}{data.canWrite && <IconButton icon="slash" label={`Block ${data.name}`} onPress={block} />}</Row>}
      footer={data.canWrite ? <Row style={{ alignItems: 'flex-end' }}>
        <TextInput aria-label="Message" placeholder="Write a message" placeholderTextColor={color.muted} value={text} onChangeText={setText} multiline maxLength={1000}
          onKeyPress={(e) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !(e.nativeEvent as unknown as KeyboardEvent).shiftKey) { e.preventDefault(); send(); } }}
          style={{ flex: 1, minWidth: 0, minHeight: 50, maxHeight: 130, borderRadius: 16, borderWidth: 1.5, borderColor: color.field, paddingHorizontal: 15, paddingVertical: 13, fontFamily: font.medium, fontSize: 16, color: color.ink }} />
        <Pressable role="button" aria-label="Send" disabled={!text.trim() || sending} onPress={send} style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center', opacity: text.trim() && !sending ? 1 : 0.4 }}><Icon name="send" tint={color.white} /></Pressable>
      </Row> : <Small center>This conversation has ended.</Small>}>
      <Pressable role="link" onPress={() => router.push(`/request/${data.requestId}`)} style={{ alignSelf: 'center', flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: color.wash, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 16, marginBottom: 6, maxWidth: '90%' }}><Icon name="droplet" size={15} tint={color.brand} /><Small lines={1} tint={color.ink} style={{ flexShrink: 1 }}>{data.hospital}</Small><Icon name="chevron-right" size={15} tint={color.muted} /></Pressable>
      {!messages.length ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}><Body center style={{ maxWidth: 320 }}>Agree on a time and where to meet at the hospital. Never pay for blood, and never send money in advance.</Body></View>
        : <FlatList inverted data={messages} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 10, gap: 6, width: '100%', maxWidth: 760, alignSelf: 'center' }}
          renderItem={({ item: m, index }) => {
            const older = messages[index + 1];
            const newDay = !older || date(older.createdAt) !== date(m.createdAt);
            return <View>{newDay && <Small center style={{ marginVertical: 10, fontSize: 13 }}>{date(m.createdAt)}</Small>}
              <View style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: m.mine ? color.ink : color.card, borderRadius: 18, borderBottomRightRadius: m.mine ? 5 : 18, borderBottomLeftRadius: m.mine ? 18 : 5, paddingVertical: 9, paddingHorizontal: 14, borderWidth: m.mine ? 0 : 1, borderColor: color.line }}>
                <Text selectable style={{ fontFamily: font.medium, fontSize: 16, lineHeight: 22, color: m.mine ? color.white : color.ink }}>{m.body}</Text>
                <Text style={{ fontFamily: font.medium, fontSize: 12, color: m.mine ? '#CDBFD4' : color.muted, alignSelf: 'flex-end' }}>{`${clock(m.createdAt)}${m.mine && m.isRead ? ', read' : ''}`}</Text></View></View>;
          }} />}
    </Screen>
  );
}
