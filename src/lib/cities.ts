import data from '../../server/data/cities.json';

/** City centres, for people who prefer not to share a location. */
const list = data as [string, number, number][];
export type Place = { city: string; lat: number; lng: number };
export const CITIES: Place[] = list.map(([city, lat, lng]) => ({ city, lat, lng }));
/** Kilometres between two points: close enough for distances inside a country. */
export const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * 111.2;
export const nearestCity = (lat: number, lng: number) => CITIES.reduce((best, c) => {
  const d = (c.lat - lat) ** 2 + ((c.lng - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
  return d < best.d ? { d, city: c.city } : best;
}, { d: Infinity, city: '' }).city;
