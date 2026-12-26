import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { GroupPicker } from '@/components/Blood';
import { useFeedback } from '@/components/Feedback';
import { Calendar, CityPicker, Stepper } from '@/components/Pickers';
import { Body, Button, Card, Chips, Field, Heading, Icon, Rise, Row, Screen, Small, Strong } from '@/components/ui';
import { api } from '@/lib/api';
import { CITIES, type Place } from '@/lib/cities';
import { day, neededBy as dateWords } from '@/lib/format';
import { useUser } from '@/lib/session';
import { color } from '@/lib/theme';
import type { HospitalPlace } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

type Filled = { bloodGroup: string | null; units: number | null; patientName: string | null; hospital: string | null; city: string | null; urgency: 'Critical' | 'Urgent' | 'Planned' | null; neededBy: string | null; ai: boolean };

export default function NewRequest() {
  const user = useUser();
  const { attempt, toast } = useFeedback();
  const [words, setWords] = useState('');
  const [read, setRead] = useState<{ missing: string[]; ai: boolean } | null>(null);
  const [bloodGroup, setGroup] = useState('');
  const [units, setUnits] = useState(1);
  const [patientName, setPatient] = useState('');
  const [place, setPlace] = useState<Place>({ city: user.city, lat: user.lat, lng: user.lng });
  const [hospital, setHospital] = useState('');
  const [picked, setPicked] = useState<HospitalPlace | null>(null);
  const [urgency, setUrgency] = useState<'Critical' | 'Urgent' | 'Planned'>('Urgent');
  const [neededBy, setNeededBy] = useState(day(1));
  const [calendar, setCalendar] = useState(false);
  const [note, setNote] = useState('');
  const places = useLoad<HospitalPlace[]>(`/places?lat=${place.lat}&lng=${place.lng}`);
  const search = hospital.trim().toLowerCase();
  const matches = search.length > 1 && !picked ? (places.data || []).filter((p) => search.split(/\s+/).every((part) => p.name.toLowerCase().includes(part))).slice(0, 5) : [];

  /** Fills in only what the message says. The person checks everything before posting. */
  const fill = () => attempt(async () => {
    const r = await api<Filled>('POST', '/assistant/request', { text: words });
    if (r.bloodGroup) setGroup(r.bloodGroup);
    if (r.units) setUnits(r.units);
    if (r.patientName) setPatient(r.patientName);
    const city = CITIES.find((c) => c.city === r.city);
    if (city && city.city !== place.city) setPlace(city);
    if (r.hospital) { setHospital(r.hospital); setPicked(null); }
    if (r.urgency) setUrgency(r.urgency);
    if (r.neededBy) { setNeededBy(r.neededBy); setCalendar(![day(), day(1)].includes(r.neededBy)); }
    const missing = ([['blood group', r.bloodGroup], ['patient’s name', r.patientName], ['hospital', r.hospital]] as const).filter(([, found]) => !found).map(([name]) => name);
    if (missing.length === 3 && !r.units && !r.city) return toast('Nothing could be read from that. Fill in the form below.', true);
    setRead({ missing, ai: r.ai });
  });

  const submit = () => attempt(async () => {
    // A name typed in full counts as picked. Otherwise only the city is known, and nobody is sent to a pin.
    const known = picked || (places.data || []).find((p) => p.name.toLowerCase() === search);
    const { lat, lng } = known || place;
    const { id } = await api<{ id: number }>('POST', '/requests', { bloodGroup, units, patientName, hospital, city: place.city, lat, lng, exactPlace: !!known, urgency, neededBy, note });
    router.replace(`/request/${id}`);
  }, 'Your request is live');

  return (
    <Screen title="Ask for blood" back narrow footer={<Button label="Post request" disabled={!bloodGroup || patientName.trim().length < 2 || !hospital.trim()} onPress={submit} />}>
      <Card style={{ backgroundColor: color.ink, gap: 12 }}>
        <Row><Icon name="edit-3" tint={color.blush} /><Heading tint={color.white} style={{ flex: 1 }}>Say it in your own words</Heading></Row>
        <Small tint="#D9CDE0">Type or paste a message in English, Urdu or Roman Urdu and the form is filled in for you.</Small>
        <Field label="Your message" value={words} onChangeText={setWords} multiline maxLength={1000} placeholder="2 bottle B+ blood chahiye, Shifa Hospital Islamabad, kal tak" labelTint={color.white} />
        <Button label="Fill in the form" disabled={words.trim().length < 3} onPress={fill} />
        {read && <Rise key={read.missing.join()}><Small tint={color.white}>{`Filled in${read.ai ? ' by AI' : ''}. Check every answer below${read.missing.length ? `, and add the ${read.missing.join(' and ')}` : ''}.`}</Small></Rise>}
      </Card>
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>The patient’s blood group</Strong><GroupPicker value={bloodGroup} onChange={setGroup} showDonors label="The patient's blood group" />{!!bloodGroup && <Small>Donors with the lighter groups can also give to this patient.</Small>}</View>
      <Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><Strong style={{ fontSize: 15 }}>Units needed</Strong><Small>One donor usually gives one unit.</Small></View><Stepper label="units" value={units} onChange={setUnits} min={1} max={20} /></Row>
      <Field label="Patient’s name" value={patientName} onChangeText={setPatient} maxLength={60} hint="Shown only to donors you accept." />
      <CityPicker value={place} onChange={(p) => { setPlace(p); setPicked(null); }} />
      <View style={{ gap: 8 }}>
        <Field label="Hospital" value={hospital} onChangeText={(t) => { setHospital(t); setPicked(null); }} maxLength={120} placeholder="Start typing its name" hint={picked ? 'Donors will see it on the map and get directions.' : search.length > 1 ? 'Choose it from the list if it is there, so donors see the exact place.' : undefined} />
        {matches.length > 0 && <Card style={{ paddingVertical: 4 }}>{matches.map((p, i) => <Pressable key={p.id} role="button" onPress={() => { setPicked(p); setHospital(p.name.slice(0, 120)); }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: i ? 1 : 0, borderColor: color.line }}><Icon name="map-pin" size={17} tint={color.brand} /><Body tint={color.ink} style={{ flex: 1, paddingVertical: 8 }}>{p.name}</Body></Pressable>)}</Card>}
      </View>
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>How urgent is it?</Strong><Chips label="Urgency" value={urgency} onChange={(u) => { setUrgency(u); if (u === 'Critical') setNeededBy(day()); }} options={[{ value: 'Critical', label: 'Critical' }, { value: 'Urgent', label: 'Urgent' }, { value: 'Planned', label: 'Planned' }]} />{urgency === 'Critical' && <Small tint={color.brandDark}>Ask the hospital’s blood bank as well. Do not wait for this app alone.</Small>}</View>
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>{`Needed ${dateWords(neededBy)}`}</Strong>
        <Chips label="Needed by" value={calendar ? 'other' : neededBy} onChange={(v) => { setCalendar(v === 'other'); if (v !== 'other') setNeededBy(v); }} options={[{ value: day(), label: 'Today' }, { value: day(1), label: 'Tomorrow' }, { value: 'other', label: 'Another day' }]} />
        {calendar && <Calendar value={neededBy} onChange={setNeededBy} min={day()} max={day(90)} />}</View>
      <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Ward, visiting hours, anything a donor should know" hint="Everyone can read this. Leave out names and phone numbers." />
    </Screen>
  );
}
