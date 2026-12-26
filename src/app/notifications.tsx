import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Card, Empty, Pending, Rise, Screen, Small, Strong } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useSession } from '@/lib/session';
import { color } from '@/lib/theme';
import type { Notice } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function Notifications() {
  const { data, error, reload } = useLoad<Notice[]>('/notifications');
  const { refreshCounts } = useSession();
  const unread = data?.some((n) => !n.isRead);
  useEffect(() => { if (unread) api('POST', '/notifications/read').then(refreshCounts).catch(() => {}); }, [unread, refreshCounts]);
  return (
    <Screen title="Notifications" back onRefresh={reload}>
      {!data ? <Pending error={error} retry={reload} /> : !data.length ? <Empty icon="bell" title="Nothing yet" text="You will be told here about requests you can help with and answers to yours." />
        : data.map((n, i) => <Rise key={n.id} index={i}><Card onPress={() => router.push(n.link as Href)} style={{ flexDirection: 'row', gap: 12, padding: 15 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, marginTop: 7, backgroundColor: n.isRead ? 'transparent' : color.brand }} /><View style={{ flex: 1, gap: 2 }}><Strong>{n.title}</Strong><Small tint={color.body}>{n.body}</Small><Small style={{ fontSize: 13 }}>{ago(n.createdAt)}</Small></View></Card></Rise>)}
    </Screen>
  );
}
