import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Drop } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Map } from '@/components/Map';
import { Stepper } from '@/components/Pickers';
import { UrgencyTag } from '@/components/RequestCard';
import { Body, Button, Card, Empty, Heading, Icon, IconButton, Pending, Rise, Row, Screen, Small, Strong, Tag, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, call, date, directions, distance, neededBy, shareRequest, units } from '@/lib/format';
import { color } from '@/lib/theme';
import type { Donor, Offer, RequestDetail } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

const WORDS = { Pending: 'Waiting', Accepted: 'Coming', Declined: 'Declined', Withdrawn: 'Withdrawn', Donated: 'Donated' };

function OfferCard({ offer: o, open, act }: { offer: Offer; open: boolean; act: (id: number, action: string, extra?: object) => Promise<unknown> }) {
  const [confirming, setConfirming] = useState(false);
  const [given, setGiven] = useState(1);
  const answer = open && o.status === 'Pending' && o.origin === 'donor';
  return (
    <Card style={{ gap: 12, padding: 15 }}>
      <Row gap={13}><Drop group={o.bloodGroup} size={48} tint={['Pending', 'Accepted', 'Donated'].includes(o.status) ? color.brand : color.muted} />
        <View style={{ flex: 1 }}><Strong>{o.name}</Strong><Small>{`${o.city}, ${distance(o.km)}`}</Small></View>
        <Tag label={o.status === 'Pending' && o.origin === 'invite' ? 'Asked' : o.status === 'Donated' ? `Gave ${units(o.units!)}` : WORDS[o.status]} tone={['Accepted', 'Donated'].includes(o.status) ? 'ready' : 'plain'} /></Row>
      {answer && <Row><Button small label="Accept" onPress={() => act(o.id, 'accept')} style={{ flex: 1 }} /><Button small kind="plain" label="Decline" onPress={() => act(o.id, 'decline')} style={{ flex: 1 }} /></Row>}
      {o.status === 'Accepted' && !confirming && <Row wrap><Button small kind="dark" icon="message-circle" label="Chat" onPress={() => router.push(`/chat/${o.id}`)} />{o.phone && <Button small kind="plain" icon="phone" label="Call" onPress={() => call(o.phone!)} />}{open && <Button small kind="plain" icon="check" label="They donated" onPress={() => setConfirming(true)} />}</Row>}
      {confirming && o.status === 'Accepted' && <Rise style={{ gap: 10 }}><Row style={{ justifyContent: 'space-between' }}><Strong>Units given</Strong><Stepper label="units" value={given} onChange={setGiven} min={1} max={4} /></Row>
        <Row><Button small label="Confirm donation" onPress={() => act(o.id, 'donated', { units: given })} style={{ flex: 1 }} /><Button small kind="plain" label="Not yet" onPress={() => setConfirming(false)} /></Row></Rise>}
    </Card>
  );
}

export default function Request() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { attempt, confirm, toast } = useFeedback();
  const { data: r, error, reload } = useLoad<RequestDetail>(`/requests/${id}`, 15_000);
  const live = !!r?.own && r.status === 'Open' && !r.expired;
  const suggested = useLoad<Donor[]>(live ? `/donors?group=${encodeURIComponent(r.bloodGroup)}&km=100&lat=${r.lat}&lng=${r.lng}` : null);
  if (!r) return <Screen title="Request" back><Pending error={error} retry={reload} /></Screen>;

  const act = (offerId: number, action: string, extra = {}) => attempt(async () => { await api('PATCH', `/offers/${offerId}`, { action, ...extra }); await reload(); }, { accept: 'You are connected', decline: 'Declined', withdraw: 'Withdrawn', donated: 'Donation recorded. Thank them for us.' }[action]);
  const post = (path: string, body: object | undefined, done: string) => attempt(async () => { await api('POST', `/requests/${r.id}/${path}`, body); await Promise.all([reload(), suggested.reload()]); }, done);
  const withdraw = async () => { if (await confirm({ title: 'Can you no longer go?', text: 'The person asking is told straight away, so they can find someone else.', yes: 'Withdraw', danger: true })) await act(r.myOffer!.id, 'withdraw'); };
  const close = async () => { if (await confirm({ title: 'Close this request?', text: 'Donors who offered are told that blood is no longer needed.', yes: 'Close request', danger: true })) await attempt(async () => { await api('PATCH', `/requests/${r.id}/cancel`); await reload(); }, 'Request closed'); };

  const share = () => attempt(async () => { if (await shareRequest(r) === 'copied') toast('Copied. Paste it into any chat.'); });

  const mine = r.myOffer; const open = r.status === 'Open' && !r.expired;
  const invited = mine?.status === 'Pending' && mine.origin === 'invite';
  const asked = new Set(r.offers.map((o) => o.donorId));
  const more = (suggested.data || []).filter((d) => !asked.has(d.id)).slice(0, 8);

  let footer = null;
  if (!r.own && open) {
    if (invited) footer = <Row><Button label="I can donate" onPress={() => act(mine.id, 'accept')} style={{ flex: 1 }} /><Button kind="plain" label="Not this time" onPress={() => act(mine.id, 'decline')} /></Row>;
    else if (mine?.status === 'Accepted') footer = <Row><Button kind="dark" icon="message-circle" label="Open chat" onPress={() => router.push(`/chat/${mine.id}`)} style={{ flex: 1 }} /><Button kind="plain" label="Withdraw" onPress={withdraw} /></Row>;
    else if (mine?.status === 'Pending') footer = <Button kind="plain" label="Withdraw my offer" onPress={withdraw} />;
    else if ((!mine || mine.status === 'Withdrawn') && r.compatible) footer = <Button label="I can donate" icon="heart" disabled={!r.canDonate} onPress={() => post('offer', undefined, 'Offer sent')} />;
  }
  const message = r.own ? null
    : mine?.status === 'Accepted' ? 'You are connected. Agree on a time in the chat, and bring your identity card.'
    : invited ? `${r.ownerName} asked you personally.`
    : mine?.status === 'Pending' ? 'Your offer was sent. You will be told when it is answered.'
    : mine?.status === 'Declined' ? 'This offer was declined.'
    : mine?.status === 'Donated' ? 'You donated for this patient. Thank you.'
    : !r.compatible ? `Your blood group does not suit a ${r.bloodGroup} patient. You could share this with someone who can help.`
    : !r.canDonate && open ? 'You are resting or not available, so you cannot offer yet. Check your profile.' : null;

  return (
    <Screen title="Request" back footer={footer} onRefresh={reload}>
      <Rise><Card style={{ gap: 14 }}>
        <Row gap={16}><Drop group={r.bloodGroup} size={82} tint={!open ? color.muted : r.urgency === 'Critical' ? color.brandDark : color.brand} pulse={open && r.urgency === 'Critical'} />
          <View style={{ flex: 1, gap: 5 }}><Title lines={3}>{r.hospital}</Title><Small>{r.own ? r.city : `${r.city}, ${distance(r.km || 0)}`}</Small>
            {open ? <UrgencyTag urgency={r.urgency} /> : <Tag label={r.status === 'Open' ? 'Date passed' : r.status} tone={r.status === 'Fulfilled' ? 'ready' : 'plain'} />}</View></Row>
        <View style={{ gap: 7 }}><Row style={{ justifyContent: 'space-between' }}><Strong>{`${r.unitsGiven} of ${units(r.units)} given`}</Strong><Small>{`Needed ${neededBy(r.neededBy)}`}</Small></Row>
          <View role="progressbar" aria-label="Units given" aria-valuenow={r.unitsGiven} aria-valuemin={0} aria-valuemax={r.units} style={{ height: 8, borderRadius: 4, backgroundColor: color.wash, overflow: 'hidden' }}><View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, (r.unitsGiven / r.units) * 100)}%`, backgroundColor: color.ready }} /></View></View>
        {r.patientName && <Body>{`For ${r.patientName}`}</Body>}
        {r.note && <Body>{r.note}</Body>}
        <Small>{r.own ? `Posted ${ago(r.createdAt)}` : `Posted by ${r.ownerName}, ${ago(r.createdAt)}`}</Small>
      </Card></Rise>
      {message && <Card style={{ backgroundColor: mine?.status === 'Accepted' || mine?.status === 'Donated' ? color.readySoft : color.wash, boxShadow: 'none', flexDirection: 'row', alignItems: 'center', gap: 12 }}><Body tint={color.ink} style={{ flex: 1 }}>{message}</Body>{r.ownerPhone && <IconButton icon="phone" label={`Call ${r.ownerName}`} onPress={() => call(r.ownerPhone!)} />}</Card>}
      {r.exactPlace && <View style={{ height: 190, borderRadius: 20, overflow: 'hidden' }}><Map markers={[{ id: 'here', lat: r.lat, lng: r.lng, kind: r.urgency === 'Critical' ? 'critical' : 'request', label: r.bloodGroup, title: r.hospital }]} /></View>}
      <Row wrap><Button small kind="plain" icon="navigation" label="Directions" onPress={() => directions(r.exactPlace ? r : `${r.hospital}, ${r.city}`)} />{open && <Button small kind="plain" icon="share-2" label="Share" onPress={share} />}</Row>
      {r.own && <>
        {r.offers.length > 0 && <Heading>Donors</Heading>}{r.offers.map((o) => <OfferCard key={o.id} offer={o} open={open} act={act} />)}
        {open && <><Heading style={{ marginTop: 6 }}>Ask someone nearby</Heading>
          {!suggested.data ? <Pending error={suggested.error} retry={suggested.reload} /> : more.length ? more.map((d) => <Card key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}><Drop group={d.bloodGroup} size={46} /><View style={{ flex: 1 }}><Strong>{d.name}</Strong><Small>{`${d.city}, ${distance(d.km)}`}</Small></View><Button small kind="plain" label="Ask" onPress={() => post('invite', { donorId: d.id }, `${d.name} was asked`)} /></Card>)
            : <Card><Empty icon="users" title="No other donors within 100 km" text="Your request stays open. Donors who join see it straight away." /></Card>}
        </>}
        {r.status === 'Open' && <Button kind="danger" label="Close request" onPress={close} style={{ marginTop: 6 }} />}
        {r.status !== 'Open' && <Row><Icon name="info" size={16} tint={color.muted} /><Small>{`This request is closed. It was needed by ${date(r.neededBy)}.`}</Small></Row>}
      </>}
    </Screen>
  );
}
