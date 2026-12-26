import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Drop } from '@/components/Blood';
import { Card, Empty, Pending, Rise, Screen, Segments, Small, Strong } from '@/components/ui';
import { date, units } from '@/lib/format';
import { color } from '@/lib/theme';
import type { Donation } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function History() {
  const [tab, setTab] = useState<'donated' | 'received'>('donated');
  const { data, error, reload } = useLoad<{ donated: Donation[]; received: Donation[] }>('/history');
  return (
    <Screen title="History" back onRefresh={reload}>
      <Segments value={tab} onChange={setTab} options={[{ value: 'donated', label: 'Donated' }, { value: 'received', label: 'Received' }]} />
      {!data ? <Pending error={error} retry={reload} /> : !data[tab].length
        ? <Empty icon="clock" title={tab === 'donated' ? 'No donations yet' : 'Nothing received yet'} text={tab === 'donated' ? 'After you donate, the person who asked confirms it and it is recorded here.' : 'Donations you confirm on your own requests are recorded here.'} />
        : data[tab].map((h, i) => <Rise key={h.id} index={i}><Card onPress={() => router.push(`/request/${h.requestId}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Drop group={h.bloodGroup} size={52} />
          <View style={{ flex: 1, gap: 1 }}><Strong>{h.hospital}</Strong><Small>{`${units(h.units)}, ${date(h.donatedOn)}`}</Small><Small tint={color.body}>{tab === 'donated' ? `For a request by ${h.name}` : `Given by ${h.name}`}</Small></View></Card></Rise>)}
    </Screen>
  );
}
