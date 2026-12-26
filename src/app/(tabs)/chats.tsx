import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Drop } from '@/components/Blood';
import { Card, Empty, Pending, Rise, Row, Screen, Small, Strong } from '@/components/ui';
import { ago } from '@/lib/format';
import { color, font } from '@/lib/theme';
import type { Chat } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function Chats() {
  const { data, error, reload } = useLoad<Chat[]>('/chats', 15_000);
  return (
    <Screen title="Chats" onRefresh={reload}>
      {!data ? <Pending error={error} retry={reload} /> : !data.length
        ? <Empty icon="message-circle" title="No conversations yet" text="A chat opens when a donor and the person asking have both said yes." />
        : data.map((chat, i) => <Rise key={chat.id} index={i}><Card label={`Chat with ${chat.name}`} onPress={() => router.push(`/chat/${chat.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}>
          <Drop group={chat.bloodGroup} size={48} tint={['Accepted', 'Donated'].includes(chat.status) ? color.brand : color.muted} />
          <View style={{ flex: 1, gap: 2 }}><Row style={{ justifyContent: 'space-between' }}><Strong lines={1} style={{ flex: 1 }}>{chat.name}</Strong><Small style={{ fontSize: 13 }}>{ago(chat.lastAt)}</Small></Row>
            <Row><Small lines={1} tint={chat.unread ? color.ink : undefined} style={{ flex: 1 }}>{chat.lastMessage || `You are connected about ${chat.hospital}. Say hello.`}</Small>
              {chat.unread > 0 && <View aria-label={`${chat.unread} unread`} style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: color.white, fontFamily: font.bold, fontSize: 12 }}>{chat.unread}</Text></View>}</Row></View>
        </Card></Rise>)}
    </Screen>
  );
}
