import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Drop } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Body, Button, Card, goBack, Heading, Pending, Rise, Row, Screen, Small, Strong, Tag, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { canGive } from '@/lib/blood';
import { date, distance, neededBy } from '@/lib/format';
import { color } from '@/lib/theme';
import type { Donor, RequestCard } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function DonorPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { attempt, confirm } = useFeedback();
  const { data: d, error, reload } = useLoad<Donor>(`/donors/${id}`);
  const requests = useLoad<{ mine: RequestCard[] }>('/requests');
  if (!d) return <Screen title="Donor" back><Pending error={error} retry={reload} /></Screen>;
  const open = (requests.data?.mine || []).filter((r) => r.status === 'Open' && !r.expired && canGive(d.bloodGroup, r.bloodGroup));
  const ask = (r: RequestCard) => attempt(async () => { await api('POST', `/requests/${r.id}/invite`, { donorId: d.id }); router.push(`/request/${r.id}`); }, `${d.name} was asked`);
  const block = async () => {
    if (await confirm({ title: `Block ${d.name}?`, text: 'You will no longer see each other, and any open conversation ends. You can undo this in your profile settings.', yes: 'Block', danger: true })
      && await attempt(() => api('POST', `/blocks/${d.id}`), 'Blocked')) goBack();
  };
  return (
    <Screen title="Donor" back narrow>
      <Rise><Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}><Drop group={d.bloodGroup} size={104} tint={d.canDonate ? color.brand : color.muted} /><Title center>{d.name}</Title><Small>{`${d.city}, ${distance(d.km)}`}</Small><Tag label={d.canDonate ? 'Ready to donate' : 'Not available now'} tone={d.canDonate ? 'ready' : 'plain'} />
        <Small center>{`${d.donations ? `${d.donations} confirmed ${d.donations === 1 ? 'donation' : 'donations'} here` : 'No donations recorded here yet'}. Joined ${date(d.createdAt!)}.`}</Small></Card></Rise>
      {d.canDonate && requests.data && <>
        <Heading>Ask {d.name.split(' ')[0]} to donate</Heading>
        {open.length ? open.map((r) => <Card key={r.id} style={{ padding: 14 }}><Row gap={12}><Drop group={r.bloodGroup} size={44} /><View style={{ flex: 1 }}><Strong lines={1}>{r.hospital}</Strong><Small>{`For ${r.patientName}, ${neededBy(r.neededBy)}`}</Small></View><Button small label="Ask" onPress={() => ask(r)} /></Row></Card>)
          : <><Body>First say what is needed and where. Then you can ask this donor, and they decide.</Body><Button label="Post a request" onPress={() => router.push('/request/new')} /></>}
      </>}
      <Button kind="plain" small icon="slash" label="Block this person" onPress={block} style={{ alignSelf: 'center', marginTop: 8 }} />
    </Screen>
  );
}
