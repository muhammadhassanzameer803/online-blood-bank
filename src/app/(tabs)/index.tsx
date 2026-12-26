import { router } from 'expo-router';
import { Pressable, Switch, View } from 'react-native';
import { Drop } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Logo } from '@/components/Logo';
import { RequestCard } from '@/components/RequestCard';
import { Body, Card, Display, Empty, Heading, Icon, IconButton, Pending, Rise, Row, Screen, Small, Strong, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { useSession, useUser } from '@/lib/session';
import { color } from '@/lib/theme';
import type { RequestCard as Request, User } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

type Home = { unitsGiven: number; donorsNearby: number; nearby: Request[]; mine: Request[] };

const Tile = ({ icon, title, text, onPress, dark }: { icon: IconName; title: string; text: string; onPress: () => void; dark?: boolean }) => (
  <Pressable role="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, borderRadius: 20, padding: 18, gap: 22, backgroundColor: dark ? color.ink : color.brand, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
    <Icon name={icon} size={26} tint={color.white} /><View style={{ gap: 2 }}><Heading tint={color.white}>{title}</Heading><Small tint={color.white}>{text}</Small></View>
  </Pressable>
);

export default function HomeScreen() {
  const user = useUser();
  const { counts, setUser } = useSession();
  const { attempt } = useFeedback();
  const { data, error, reload } = useLoad<Home>('/home', 60_000);
  const toggle = async (available: boolean) => {
    await attempt(async () => { setUser({ ...user, available }); try { setUser(await api<User>('PATCH', '/me', { available })); } catch (e) { setUser(user); throw e; } });
  };
  const status = !user.available ? 'You are not shown to people looking for blood.' : user.canDonate ? 'People nearby can ask you for blood.' : `Resting after your last donation, until ${date(user.nextDonation!)}.`;

  return (
    <Screen onRefresh={reload}>
      <Row style={{ justifyContent: 'space-between' }}><Logo size={32} /><IconButton icon="bell" label={counts.notifications ? `Notifications, ${counts.notifications} new` : 'Notifications'} dot={counts.notifications > 0} onPress={() => router.push('/notifications')} /></Row>
      <Display style={{ marginTop: 4 }}>{`Hello, ${user.name.split(' ')[0]}`}</Display>
      <Rise><Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Drop group={user.bloodGroup} size={66} tint={user.canDonate ? color.brand : color.muted} />
        <View style={{ flex: 1, gap: 2 }}><Strong>{user.canDonate ? 'Ready to donate' : user.available ? 'Resting' : 'Not available'}</Strong><Small>{status}</Small></View>
        <Switch aria-label="Available to donate" value={user.available} onValueChange={toggle} trackColor={{ true: color.ready, false: color.field }} thumbColor={color.white} {...{ activeThumbColor: color.white }} />
      </Card></Rise>
      <Rise index={1}><Row gap={12} style={{ alignItems: 'stretch' }}>
        <Tile icon="plus-circle" title="Ask for blood" text="Tell donors near the hospital" onPress={() => router.push('/request/new')} />
        <Tile dark icon="map" title="Find donors" text={data ? (data.donorsNearby ? `${data.donorsNearby} ready within 50 km` : 'Search on the map') : ' '} onPress={() => router.push('/find')} />
      </Row></Rise>
      {!data ? <Pending error={error} retry={reload} /> : <>
        {data.mine.length > 0 && <><Heading style={{ marginTop: 8 }}>Your open requests</Heading>{data.mine.map((r, i) => <RequestCard key={r.id} request={r} own index={i} />)}</>}
        <Heading style={{ marginTop: 8 }}>You can help here</Heading>
        {data.nearby.length ? data.nearby.map((r, i) => <RequestCard key={r.id} request={r} index={i} />)
          : <Card><Empty icon="sun" title="No one nearby is waiting" text="When someone within 100 km needs blood you can give, it appears here and in your notifications." /></Card>}
        <Rise index={3}><Card onPress={() => router.push('/history')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: color.readySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" tint={color.ready} /></View>
          <View style={{ flex: 1 }}><Strong>{data.unitsGiven ? `You have given ${data.unitsGiven} ${data.unitsGiven === 1 ? 'unit' : 'units'}` : 'Your first donation'}</Strong><Small>{data.unitsGiven ? 'See your donation history' : 'It will be recorded in your history'}</Small></View><Icon name="chevron-right" tint={color.muted} /></Card></Rise>
        <Card onPress={() => router.push('/assistant')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="message-square" tint={color.brand} /></View>
          <View style={{ flex: 1 }}><Strong>Ask the helper</Strong><Small>Questions about giving blood, in English or Urdu</Small></View><Icon name="chevron-right" tint={color.muted} /></Card>
        <Card onPress={() => router.push('/guide')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: color.wash, boxShadow: 'none' }}><Icon name="book-open" /><Body style={{ flex: 1 }}>Before you donate: who can give, how to prepare and what happens after.</Body><Icon name="chevron-right" tint={color.muted} /></Card>
      </>}
    </Screen>
  );
}
