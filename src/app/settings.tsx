import { useState } from 'react';
import { View } from 'react-native';
import { GroupPicker } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Calendar, CityPicker } from '@/components/Pickers';
import { Body, Button, Card, Chips, Field, Heading, Row, Screen, Strong } from '@/components/ui';
import { api } from '@/lib/api';
import type { Place } from '@/lib/cities';
import { day } from '@/lib/format';
import { useSession, useUser } from '@/lib/session';
import type { User } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function Settings() {
  const user = useUser();
  const { setUser, leave } = useSession();
  const { attempt, confirm } = useFeedback();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [bloodGroup, setGroup] = useState(user.bloodGroup);
  const [place, setPlace] = useState<Place>({ city: user.city, lat: user.lat, lng: user.lng });
  const [donated, setDonated] = useState<'never' | 'date'>(user.lastDonation ? 'date' : 'never');
  const [last, setLast] = useState(user.lastDonation);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [closing, setClosing] = useState('');
  const blocked = useLoad<{ id: number; name: string }[]>('/blocks');

  const save = () => attempt(async () => setUser(await api<User>('PATCH', '/me', { name, phone, bloodGroup, ...place, lastDonation: donated === 'date' ? last : null })), 'Profile saved');
  const changePassword = () => attempt(async () => { await api('POST', '/me/password', { currentPassword: current, newPassword: next }); setCurrent(''); setNext(''); }, 'Password changed. Other devices were signed out.');
  const remove = async () => {
    if (await confirm({ title: 'Delete your account?', text: 'Your profile, requests, chats and history are removed for good. This cannot be undone.', yes: 'Delete everything', danger: true }))
      await attempt(async () => { await api('POST', '/me/delete', { currentPassword: closing }); await leave(true); }, 'Your account was deleted');
  };
  return (
    <Screen title="Edit profile" back narrow>
      <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" maxLength={60} />
      <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={20} />
      <CityPicker value={place} onChange={setPlace} />
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>Blood group</Strong><GroupPicker value={bloodGroup} onChange={setGroup} /></View>
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>Last donation</Strong><Chips label="Last donation" value={donated} onChange={setDonated} options={[{ value: 'never', label: 'Never or not sure' }, { value: 'date', label: 'On a date' }]} />{donated === 'date' && <Calendar value={last} onChange={setLast} min="2000-01-01" max={day()} />}</View>
      <Button label="Save profile" onPress={save} disabled={donated === 'date' && !last} />

      <Heading style={{ marginTop: 20 }}>Change password</Heading>
      <Field label="Current password" value={current} onChangeText={setCurrent} secure autoCapitalize="none" autoComplete="current-password" />
      <Field label="New password" value={next} onChangeText={setNext} secure autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters." />
      <Button label="Change password" kind="dark" disabled={!current || next.length < 8} onPress={changePassword} />

      {!!blocked.data?.length && <><Heading style={{ marginTop: 20 }}>Blocked people</Heading>{blocked.data.map((p) => <Card key={p.id} style={{ padding: 12 }}><Row><Strong style={{ flex: 1 }}>{p.name}</Strong><Button small kind="plain" label="Unblock" onPress={() => attempt(async () => { await api('DELETE', `/blocks/${p.id}`); await blocked.reload(); }, 'Unblocked')} /></Row></Card>)}</>}

      <Heading style={{ marginTop: 20 }}>Delete account</Heading>
      <Body>Enter your password to remove your account and everything linked to it.</Body>
      <Field label="Your password" value={closing} onChangeText={setClosing} secure autoCapitalize="none" autoComplete="off" />
      <Button label="Delete my account" kind="danger" disabled={!closing} onPress={remove} />
    </Screen>
  );
}
