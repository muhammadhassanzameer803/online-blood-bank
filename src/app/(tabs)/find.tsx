import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';
import { Drop, GroupPicker } from '@/components/Blood';
import { Map } from '@/components/Map';
import type { Marker } from '@/components/map-types';
import { CityPicker } from '@/components/Pickers';
import { Button, Card, Chips, Empty, Heading, Icon, IconButton, Pending, Row, Screen, Segments, Small, Strong } from '@/components/ui';
import { kmBetween, type Place } from '@/lib/cities';
import { call, directions, distance } from '@/lib/format';
import { useUser } from '@/lib/session';
import { color, WIDE } from '@/lib/theme';
import type { Donor, HospitalPlace } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

type What = 'donors' | 'places';

export default function Find() {
  const user = useUser();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const [what, setWhat] = useState<What>('donors');
  const [view, setView] = useState<'map' | 'list'>('map');
  const [filters, setFilters] = useState(false);
  const [group, setGroup] = useState(user.bloodGroup);
  const [km, setKm] = useState(50);
  const [exact, setExact] = useState<'any' | 'exact'>('any');
  const [place, setPlace] = useState<Place>({ city: user.city, lat: user.lat, lng: user.lng });
  const [selected, setSelected] = useState<string | null>(null);

  const at = `lat=${place.lat}&lng=${place.lng}`;
  const donors = useLoad<Donor[]>(`/donors?group=${encodeURIComponent(group)}&km=${km}&exact=${exact === 'exact' ? 1 : 0}&${at}`);
  const places = useLoad<HospitalPlace[]>(what === 'places' ? `/places?${at}` : null);
  const showing = what === 'donors' ? donors : places;
  // Blood banks first, then whatever is closest.
  const near = [...(places.data || [])].sort((a, b) => Number(b.kind === 'bank') - Number(a.kind === 'bank') || kmBetween(place, a) - kmBetween(place, b));
  const items: (Donor | HospitalPlace)[] = what === 'donors' ? donors.data || [] : near;
  const keyOf = (item: Donor | HospitalPlace) => `${what}-${item.id}`;
  const current = items.find((item) => keyOf(item) === selected);

  const markers: Marker[] = what === 'donors'
    ? (donors.data || []).map((d) => ({ id: `donors-${d.id}`, lat: d.lat, lng: d.lng, kind: 'donor', label: d.bloodGroup, title: `${d.name}, ${d.bloodGroup}` }))
    : (places.data || []).map((p) => ({ id: `places-${p.id}`, lat: p.lat, lng: p.lng, kind: p.kind, label: p.kind === 'bank' ? 'B' : 'H', title: p.name }));

  const card = (item: Donor | HospitalPlace, on = false) => {
    const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 13, padding: 14, borderWidth: 1.5, borderColor: on ? color.brand : 'transparent' };
    if ('bloodGroup' in item) {
      return <Card style={style} label={`${item.name}, ${item.bloodGroup}`} onPress={() => router.push(`/donor/${item.id}`)}><Drop group={item.bloodGroup} size={50} />
        <View style={{ flex: 1 }}><Strong>{item.name}</Strong><Small>{`${item.city}, ${distance(item.km)}`}</Small>{item.donations > 0 && <Small tint={color.ready}>{`${item.donations} confirmed ${item.donations === 1 ? 'donation' : 'donations'}`}</Small>}</View><Icon name="chevron-right" tint={color.muted} /></Card>;
    }
    return <Card style={style}><View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: item.kind === 'bank' ? color.readySoft : color.wash, alignItems: 'center', justifyContent: 'center' }}><Icon name={item.kind === 'bank' ? 'droplet' : 'plus-square'} tint={item.kind === 'bank' ? color.ready : color.body} /></View>
      <View style={{ flex: 1 }}><Strong lines={2}>{item.name}</Strong><Small>{`${item.kind === 'bank' ? 'Blood bank' : 'Hospital'}, ${distance(Math.round(kmBetween(place, item)))}`}</Small></View>
      {item.phone && <IconButton icon="phone" label={`Call ${item.name}`} onPress={() => call(item.phone!.split(/[;,]/)[0])} />}<IconButton icon="navigation" label={`Directions to ${item.name}`} onPress={() => directions(item)} /></Card>;
  };
  const summary = !showing.data ? 'Searching…' : what === 'donors' ? `${items.length} ${items.length === 1 ? 'donor' : 'donors'} can give to ${group} within ${km} km of ${place.city}` : `${items.length} hospitals and blood banks near ${place.city}`;
  const empty = !showing.data ? <Pending error={showing.error} retry={showing.reload} /> : what === 'donors'
    ? <Empty icon="search" title="No donors found here yet" text="Search further away, or post a request so new donors are told as soon as they can help." action={<Row wrap style={{ justifyContent: 'center' }}>{km < 200 && <Button small kind="plain" label="Search 200 km" onPress={() => setKm(200)} />}<Button small label="Ask for blood" onPress={() => router.push('/request/new')} /></Row>} />
    : <Empty icon="map-pin" title="No places found" text="OpenStreetMap has no hospitals listed here, or it is busy. Try again in a moment." action={<Button small kind="plain" label="Try again" onPress={places.reload} />} />;

  const controls = <View style={{ gap: 12 }}>
    <Row><View style={{ flex: 1 }}><Segments value={what} onChange={(v) => { setWhat(v); setSelected(null); }} options={[{ value: 'donors', label: 'Donors' }, { value: 'places', label: 'Hospitals' }]} /></View>
      <IconButton icon={filters ? 'x' : 'sliders'} label={filters ? 'Close filters' : 'Filters'} onPress={() => setFilters(!filters)} />
      {!wide && <IconButton icon={view === 'map' ? 'list' : 'map'} label={view === 'map' ? 'Show list' : 'Show map'} onPress={() => { setView(view === 'map' ? 'list' : 'map'); setFilters(false); }} />}</Row>
    {!filters && <Small tint={color.body}>{summary}</Small>}
  </View>;
  const form = <View style={{ gap: 16, paddingBottom: 20 }}>
    <CityPicker label="Search near" value={place} onChange={setPlace} />
    {what === 'donors' && <>
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>The patient’s blood group</Strong><GroupPicker value={group} onChange={setGroup} showDonors={exact === 'any'} label="The patient's blood group" /><Small>{exact === 'any' ? 'Lighter tiles can also give to this patient.' : 'Only the same group is searched.'}</Small></View>
      <Chips label="Which donors" value={exact} onChange={setExact} options={[{ value: 'any', label: 'All that match' }, { value: 'exact', label: `Only ${group}` }]} />
      <View style={{ gap: 8 }}><Strong style={{ fontSize: 15 }}>Distance</Strong><Chips label="Distance" value={km} onChange={setKm} options={[10, 25, 50, 200].map((n) => ({ value: n, label: `${n} km` }))} /></View>
    </>}
    <Button label={donors.data && what === 'donors' ? `Show ${donors.data.length} ${donors.data.length === 1 ? 'donor' : 'donors'}` : 'Show results'} onPress={() => setFilters(false)} />
  </View>;
  const list = <FlatList data={items} keyExtractor={(item) => String(item.id)} contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' }} renderItem={({ item }) => card(item, keyOf(item) === selected)} ListEmptyComponent={empty} />;
  const map = <View style={{ flex: 1, backgroundColor: color.wash }}>
    <Map me={place} radius={what === 'donors' ? km : undefined} markers={markers} selected={selected} onSelect={setSelected} />
    {!wide && (current ? <View style={{ position: 'absolute', left: 14, right: 14, bottom: 16 }}>{card(current)}</View>
      : showing.data && !items.length ? <View style={{ position: 'absolute', left: 14, right: 14, bottom: 16 }}><Card style={{ padding: 14, gap: 8 }}><Heading>{what === 'donors' ? 'No donors found here yet' : 'No places found'}</Heading><Row wrap>{what === 'donors' && km < 200 && <Button small kind="plain" label="Search 200 km" onPress={() => setKm(200)} />}<Button small label="Ask for blood" onPress={() => router.push('/request/new')} /></Row></Card></View> : null)}
  </View>;

  if (wide) {
    return <Row gap={0} style={{ flex: 1, alignItems: 'stretch', backgroundColor: color.paper }}>
      <View style={{ width: 420, borderRightWidth: 1, borderColor: color.line }}><View style={{ padding: 20, paddingBottom: 8 }}>{controls}</View>
        {filters ? <FlatList data={[0]} keyExtractor={String} renderItem={() => form} contentContainerStyle={{ paddingHorizontal: 20 }} /> : list}</View>{map}
    </Row>;
  }
  return <Screen scroll={false}>
    <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>{controls}</View>
    {filters ? <FlatList data={[0]} keyExtractor={String} renderItem={() => form} contentContainerStyle={{ paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled" /> : view === 'map' ? map : list}
  </Screen>;
}
