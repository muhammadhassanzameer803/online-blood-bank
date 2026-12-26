import * as Location from 'expo-location';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CITIES, nearestCity, type Place } from '@/lib/cities';
import { color, font } from '@/lib/theme';
import { useFeedback } from './Feedback';
import { Body, Button, Icon, IconButton, Row, Small, Strong } from './ui';

/** A city from the list, or the phone's own position. */
export function CityPicker({ value, onChange, label = 'City', hint }: { value: Place | null; onChange: (place: Place) => void; label?: string; hint?: string }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const inset = useSafeAreaInsets();
  const { toast } = useFeedback();
  const found = CITIES.filter((c) => c.city.toLowerCase().includes(search.trim().toLowerCase()));
  const choose = (place: Place) => { onChange(place); setOpen(false); setSearch(''); };
  const locate = async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return toast('Location is off for this app. Choose your city from the list.', true);
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      choose({ city: nearestCity(coords.latitude, coords.longitude), lat: coords.latitude, lng: coords.longitude });
    } catch { toast('Your location could not be found. Choose your city from the list.', true); }
  };
  return (
    <View style={{ gap: 6 }}>
      <Strong style={{ fontSize: 15 }}>{label}</Strong>
      <Pressable role="button" aria-label={`${label}: ${value?.city || 'not chosen'}`} onPress={() => setOpen(true)} style={{ height: 52, borderWidth: 1.5, borderColor: color.field, borderRadius: 14, backgroundColor: color.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="map-pin" size={18} tint={color.brand} /><Text style={{ flex: 1, fontFamily: font.medium, fontSize: 16, color: value ? color.ink : color.muted }}>{value?.city || 'Choose a city'}</Text><Icon name="chevron-down" size={18} tint={color.muted} />
      </Pressable>
      {hint && <Small>{hint}</Small>}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: color.paper, paddingTop: inset.top + 14, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center', gap: 12 }}>
          <Row><TextInput autoFocus aria-label="Search cities" placeholder="Search cities" placeholderTextColor={color.muted} value={search} onChangeText={setSearch} style={{ flex: 1, minWidth: 0, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: color.field, backgroundColor: color.card, paddingHorizontal: 14, fontFamily: font.medium, fontSize: 16, color: color.ink }} />
            <IconButton icon="x" label="Close" onPress={() => setOpen(false)} /></Row>
          <Button small kind="dark" icon="crosshair" label="Use my location" onPress={locate} />
          <FlatList data={found} keyExtractor={(c) => c.city} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: inset.bottom + 20 }} ListEmptyComponent={<Body style={{ paddingVertical: 20 }}>No city by that name. Choose the nearest one.</Body>}
            renderItem={({ item }) => <Pressable role="button" onPress={() => choose(item)} style={({ pressed }) => ({ minHeight: 50, justifyContent: 'center', borderBottomWidth: 1, borderColor: color.line, opacity: pressed ? 0.5 : 1 })}><Strong tint={item.city === value?.city ? color.brand : undefined}>{item.city}</Strong></Pressable>} />
        </View>
      </Modal>
    </View>
  );
}

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A month to pick a day from. Dates are plain YYYY-MM-DD, so time zones never shift them. */
export function Calendar({ value, onChange, min, max }: { value: string | null; onChange: (day: string) => void; min: string; max: string }) {
  const [month, setMonth] = useState((value || (min > '2000' ? min : max)).slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const move = (step: number) => setMonth(new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 7));
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const arrow = (step: number, off: boolean) => <Pressable role="button" aria-label={step < 0 ? 'Previous month' : 'Next month'} disabled={off} onPress={() => move(step)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.25 : 1 }}><Icon name={step < 0 ? 'chevron-left' : 'chevron-right'} /></Pressable>;
  return (
    <View style={{ borderWidth: 1, borderColor: color.line, borderRadius: 18, backgroundColor: color.card, padding: 10, maxWidth: 400 }}>
      <Row style={{ justifyContent: 'space-between' }}>{arrow(-1, month <= min.slice(0, 7))}<Strong>{`${MONTH[m - 1]} ${y}`}</Strong>{arrow(1, month >= max.slice(0, 7))}</Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ width: '14.28%', textAlign: 'center', fontFamily: font.bold, fontSize: 12, color: color.muted, paddingVertical: 4 }}>{d}</Text>)}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: '14.28%' }} />;
          const on = d === value; const off = d < min || d > max;
          return <Pressable key={d} role="button" aria-label={`${Number(d.slice(8))} ${MONTH[m - 1]} ${y}`} aria-pressed={on} disabled={off} onPress={() => onChange(d)} style={{ width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.brand : 'transparent' }}><Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? color.white : off ? '#C9BDCF' : color.ink }}>{Number(d.slice(8))}</Text></View></Pressable>;
        })}
      </View>
    </View>
  );
}

export const Stepper = ({ value, onChange, min, max, label }: { value: number; onChange: (n: number) => void; min: number; max: number; label: string }) => (
  <Row gap={4}>
    <IconButton icon="minus" label={`Fewer ${label}`} onPress={() => onChange(Math.max(min, value - 1))} />
    <Text aria-live="polite" style={{ width: 52, textAlign: 'center', fontFamily: font.display, fontSize: 24, color: color.ink }}>{value}</Text>
    <IconButton icon="plus" label={`More ${label}`} onPress={() => onChange(Math.min(max, value + 1))} />
  </Row>
);
