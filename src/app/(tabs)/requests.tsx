import { router } from 'expo-router';
import { useState } from 'react';
import { RequestCard } from '@/components/RequestCard';
import { Button, Empty, Heading, Pending, Screen, Segments, Small } from '@/components/ui';
import type { RequestCard as Request } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function Requests() {
  const [tab, setTab] = useState<'nearby' | 'mine'>('nearby');
  const { data, error, reload } = useLoad<{ nearby: Request[]; mine: Request[] }>('/requests', 60_000);
  const fits = data?.nearby.filter((r) => r.compatible) || [];
  const others = data?.nearby.filter((r) => !r.compatible) || [];
  const ask = <Button small label="Ask for blood" icon="plus" onPress={() => router.push('/request/new')} />;
  return (
    <Screen title="Requests" right={ask} onRefresh={reload}>
      <Segments value={tab} onChange={setTab} options={[{ value: 'nearby', label: 'People asking' }, { value: 'mine', label: `Mine${data?.mine.length ? ` (${data.mine.length})` : ''}` }]} />
      {!data ? <Pending error={error} retry={reload} /> : tab === 'mine'
        ? data.mine.length ? data.mine.map((r, i) => <RequestCard key={r.id} request={r} own index={i} />)
          : <Empty icon="droplet" title="You have not asked for blood" text="Post a request and suitable donors within 50 km of the hospital are told straight away." action={ask} />
        : data.nearby.length ? <>
          {fits.length > 0 && <Heading>You can help</Heading>}{fits.map((r, i) => <RequestCard key={r.id} request={r} index={i} />)}
          {others.length > 0 && <><Heading style={{ marginTop: 8 }}>Other blood groups</Heading><Small>Your group does not suit these patients, but you may know someone who can help.</Small></>}{others.map((r, i) => <RequestCard key={r.id} request={r} index={i} />)}
        </> : <Empty icon="sun" title="No open requests" text="Nobody is waiting for blood right now. New requests appear here, closest first." />}
    </Screen>
  );
}
