import { router } from 'expo-router';
import { View } from 'react-native';
import { distance, neededBy, units } from '@/lib/format';
import { color } from '@/lib/theme';
import type { RequestCard as Request } from '@/lib/types';
import { Drop } from './Blood';
import { Card, Icon, Rise, Row, Small, Strong, Tag } from './ui';

export const UrgencyTag = ({ urgency }: { urgency: Request['urgency'] }) =>
  <Tag label={urgency} tone={urgency === 'Critical' ? 'solid' : urgency === 'Urgent' ? 'warn' : 'plain'} icon={urgency === 'Critical' ? 'zap' : undefined} />;

export function RequestCard({ request: r, index = 0, own }: { request: Request; index?: number; own?: boolean }) {
  const closed = own && (r.status !== 'Open' || r.expired);
  return (
    <Rise index={index}>
      <Card label={`${r.bloodGroup} needed at ${r.hospital}`} onPress={() => router.push(`/request/${r.id}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', opacity: closed ? 0.75 : 1 }}>
        <Drop group={r.bloodGroup} size={60} tint={closed ? color.muted : r.urgency === 'Critical' ? color.brandDark : color.brand} pulse={!closed && r.urgency === 'Critical'} />
        <View style={{ flex: 1, gap: 3 }}>
          <Strong lines={1}>{r.hospital}</Strong>
          <Small lines={1}>{own ? `For ${r.patientName}` : `${r.city}, ${distance(r.km || 0)}`}</Small>
          <Small lines={1} tint={color.body}>{r.unitsGiven ? `${r.unitsGiven} of ${units(r.units)} given` : units(r.units)}, {neededBy(r.neededBy)}</Small>
          <Row gap={6} wrap style={{ marginTop: 5 }}>
            {closed ? <Tag label={r.status === 'Open' ? 'Date passed' : r.status!} tone={r.status === 'Fulfilled' ? 'ready' : 'plain'} /> : <UrgencyTag urgency={r.urgency} />}
            {!own && r.compatible && !r.myOffer && <Tag label="You can help" tone="ready" />}
            {!own && r.myOffer && <Tag label={r.myOffer === 'Pending' ? 'Waiting' : r.myOffer} tone={r.myOffer === 'Accepted' ? 'ready' : 'plain'} />}
            {own && !closed && !!r.newOffers && <Tag label={`${r.newOffers} to answer`} tone="brand" />}
            {own && !closed && !!r.accepted && <Tag label={`${r.accepted} coming`} tone="ready" />}
          </Row>
        </View>
        <Icon name="chevron-right" tint={color.muted} />
      </Card>
    </Rise>
  );
}
