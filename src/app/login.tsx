import { router } from 'expo-router';
import { useState } from 'react';
import { useFeedback } from '@/components/Feedback';
import { Body, Button, Field, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function Login() {
  const { enter } = useSession();
  const { attempt } = useFeedback();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = () => attempt(() => enter('/login', { email, password }));
  return (
    <Screen title="Welcome back" back narrow>
      <Body>Sign in to see who needs blood near you.</Body>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="next" />
      <Field label="Password" value={password} onChangeText={setPassword} secure autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} />
      <Button label="Sign in" onPress={submit} disabled={!email || !password} style={{ marginTop: 6 }} />
      <Button label="I forgot my password" kind="plain" onPress={() => router.push('/recover')} />
    </Screen>
  );
}
