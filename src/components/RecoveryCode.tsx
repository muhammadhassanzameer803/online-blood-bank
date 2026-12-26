import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSession } from '@/lib/session';
import { color, font } from '@/lib/theme';
import { Body, Button, Icon, Rise, Row, Screen, Strong, Title } from './ui';

/** Shown once after signing up or recovering: without email delivery, this code is the only way back in. */
export function RecoveryCode() {
  const { recoveryCode, codeSaved } = useSession();
  const [saved, setSaved] = useState(false);
  return (
    <Screen narrow footer={<Button label="Continue" disabled={!saved} onPress={codeSaved} />}>
      <Rise style={{ gap: 16, paddingTop: 28 }}>
        <Title>Save your recovery code</Title>
        <Body>If you ever forget your password, this code is the only way to get your account back. Write it down or take a screenshot. It will not be shown again.</Body>
        <View style={{ backgroundColor: color.ink, borderRadius: 20, paddingVertical: 28, paddingHorizontal: 12, alignItems: 'center' }}>
          <Text selectable adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: font.display, fontSize: 25, letterSpacing: 1, color: color.white }}>{recoveryCode}</Text>
        </View>
        <Pressable role="checkbox" aria-checked={saved} onPress={() => setSaved(!saved)} style={{ paddingVertical: 10 }}>
          <Row><View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: saved ? color.brand : color.field, backgroundColor: saved ? color.brand : color.card, alignItems: 'center', justifyContent: 'center' }}>{saved && <Icon name="check" size={17} tint={color.white} />}</View><Strong>I have saved my code</Strong></Row>
        </Pressable>
      </Rise>
    </Screen>
  );
}
