import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GroupPicker } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Calendar, CityPicker } from '@/components/Pickers';
import { Body, Button, Chips, Field, goBack, Heading, Rise, Screen, Small } from '@/components/ui';
import { patientsFor } from '@/lib/blood';
import type { Place } from '@/lib/cities';
import { day } from '@/lib/format';
import { useSession } from '@/lib/session';
import { color, font } from '@/lib/theme';

const TITLES = ['Your blood group', 'How people reach you', 'Your sign-in'];

export default function Register() {
  const { enter } = useSession();
  const { attempt } = useFeedback();
  const [step, setStep] = useState(0);
  const [bloodGroup, setGroup] = useState('');
  const [recent, setRecent] = useState<'no' | 'yes'>('no');
  const [lastDonation, setLast] = useState<string | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });
  const helps = bloodGroup ? patientsFor(bloodGroup) : [];

  const done = [
    !!bloodGroup && (recent === 'no' || !!lastDonation),
    form.name.trim().length > 1 && form.phone.replace(/\D/g, '').length >= 10 && !!place,
    /^\S+@\S+\.\S+$/.test(form.email.trim()) && form.password.length >= 8,
  ][step];
  const next = () => (step < 2 ? setStep(step + 1)
    : attempt(() => enter('/register', { ...form, ...place, bloodGroup, lastDonation: recent === 'yes' ? lastDonation : null })));

  return (
    <Screen title={TITLES[step]} back={step === 0} narrow footer={<>
      <Button label={step < 2 ? 'Continue' : 'Create my account'} disabled={!done} onPress={next} />
      {step > 0 ? <Button label="Back" kind="plain" onPress={() => setStep(step - 1)} />
        : <Pressable role="link" onPress={() => { goBack(); router.push('/login'); }} style={{ padding: 8 }}><Small center tint={color.body}>Already have an account? <Text style={{ fontFamily: font.bold, color: color.brandDark }}>Sign in</Text></Small></Pressable>}
    </>}>
      <View role="progressbar" aria-label={`Step ${step + 1} of 3`} aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={3} style={{ flexDirection: 'row', gap: 6 }}>
        {TITLES.map((t, i) => <View key={t} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? color.brand : color.line }} />)}
      </View>
      <Rise key={step} style={{ gap: 18 }}>
        {step === 0 && <>
          <GroupPicker value={bloodGroup} onChange={setGroup} />
          <Body>{bloodGroup ? `You can give to ${helps.length === 8 ? 'every blood group' : helps.join(', ')}.` : 'Not sure? It is on your donor card or an old lab report.'}</Body>
          <Heading>Have you given blood in the last 3 months?</Heading>
          <Chips label="Recent donation" value={recent} onChange={setRecent} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />
          {recent === 'yes' && <Rise style={{ gap: 8 }}><Small>On which day?</Small><Calendar value={lastDonation} onChange={setLast} min={day(-120)} max={day()} /></Rise>}
        </>}
        {step === 1 && <>
          <Field label="Full name" value={form.name} onChangeText={set('name')} autoComplete="name" maxLength={60} hint="Others see only your first name and an initial until you both agree." />
          <Field label="Phone number" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" placeholder="0300 1234567" maxLength={20} hint="Shared only with someone you have agreed to help, or who helps you." />
          <CityPicker value={place} onChange={setPlace} hint="Rounded to about 1 km, so the map never shows your home." />
        </>}
        {step === 2 && <>
          <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label="Password" value={form.password} onChangeText={set('password')} secure autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters. A few unrelated words work well." />
          <Small>By creating an account you confirm you are 18 or older. <Text role="link" onPress={() => router.push('/privacy')} style={{ fontFamily: font.bold, color: color.brandDark }}>How your data is used</Text></Small>
        </>}
      </Rise>
    </Screen>
  );
}
