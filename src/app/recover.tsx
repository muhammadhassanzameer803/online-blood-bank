import { useState } from 'react';
import { useFeedback } from '@/components/Feedback';
import { Body, Button, Field, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function Recover() {
  const { enter } = useSession();
  const { attempt } = useFeedback();
  const [form, setForm] = useState({ email: '', code: '', password: '' });
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });
  return (
    <Screen title="Reset your password" back narrow>
      <Body>Use the recovery code you saved when you created your account. You will get a new one.</Body>
      <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Recovery code" value={form.code} onChangeText={set('code')} autoCapitalize="characters" autoCorrect={false} placeholder="XXXX-XXXX-XXXX-XXXX" />
      <Field label="New password" value={form.password} onChangeText={set('password')} secure autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters." />
      <Button label="Reset and sign in" disabled={!form.email || !form.code || form.password.length < 8} onPress={() => attempt(() => enter('/recover', form))} />
    </Screen>
  );
}
