import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Drop } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Body, Button, Card, Icon, Row, Screen, Small, Strong, Tag, Title, type IconName } from '@/components/ui';
import { patientsFor } from '@/lib/blood';
import { date } from '@/lib/format';
import { useSession, useUser } from '@/lib/session';
import { color } from '@/lib/theme';

const LINKS: [IconName, string, Href][] = [['clock', 'Donation history', '/history'], ['edit-3', 'Edit profile and password', '/settings'], ['message-square', 'Ask the helper', '/assistant'], ['book-open', 'Donating blood: a short guide', '/guide'], ['shield', 'Privacy', '/privacy']];

export default function Profile() {
  const user = useUser();
  const { leave } = useSession();
  const { attempt, confirm } = useFeedback();
  const gives = patientsFor(user.bloodGroup);
  const signOut = async () => { if (await confirm({ title: 'Sign out?', text: 'You will need your email and password to sign in again.', yes: 'Sign out' })) await attempt(() => leave()); };
  return (
    <Screen title="Profile">
      <Card style={{ gap: 16 }}>
        <Row gap={16}><Drop group={user.bloodGroup} size={84} tint={user.canDonate ? color.brand : color.muted} />
          <View style={{ flex: 1, gap: 4 }}><Title lines={2}>{user.name}</Title><Small>{user.city}</Small><Tag label={user.canDonate ? 'Ready to donate' : user.available ? `Resting until ${date(user.nextDonation!)}` : 'Not available'} tone={user.canDonate ? 'ready' : 'plain'} /></View></Row>
        <Body>{`Your blood can go to ${gives.length === 8 ? 'patients of every group' : `${gives.join(', ')} patients`}. ${user.lastDonation ? `You last donated on ${date(user.lastDonation)}.` : ''}`}</Body>
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        {LINKS.map(([icon, label, href], i) => <Pressable key={label} role="link" onPress={() => router.push(href)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, borderTopWidth: i ? 1 : 0, borderColor: color.line, opacity: pressed ? 0.5 : 1 })}>
          <Icon name={icon} tint={color.brand} /><Strong style={{ flex: 1 }}>{label}</Strong><Icon name="chevron-right" tint={color.muted} /></Pressable>)}
      </Card>
      <Button label="Sign out" kind="plain" icon="log-out" onPress={signOut} />
    </Screen>
  );
}
