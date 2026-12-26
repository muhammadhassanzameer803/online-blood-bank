import { Linking, Platform, Share } from 'react-native';
import { SITE } from './api';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Today plus n days as YYYY-MM-DD, on Pakistan time like the server. */
export const day = (n = 0) => new Date(Date.now() + 5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
export const date = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const neededBy = (iso: string) => (iso === day() ? 'today' : iso === day(1) ? 'tomorrow' : iso < day() ? `${date(iso)} (passed)` : `by ${date(iso)}`);
export function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 1) return 'now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  if (min < 10080) return `${Math.floor(min / 1440)} d ago`;
  return date(iso);
}
export const clock = (iso: string) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const units = (n: number) => `${n} ${n === 1 ? 'unit' : 'units'}`;
export const distance = (km: number) => (km <= 1 ? 'about 1 km away' : `${km} km away`);
export const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => {});
/** To a point, or to a name when the exact point is not known. */
export const directions = (to: { lat: number; lng: number } | string) => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${typeof to === 'string' ? encodeURIComponent(to) : `${to.lat},${to.lng}`}`).catch(() => {});

/** Opens the share sheet. Says 'copied' where a browser has none. Never includes the patient's name. */
export async function shareRequest(r: { id: number; bloodGroup: string; units: number; hospital: string; city: string; neededBy: string }) {
  const text = `${r.bloodGroup} blood needed: ${units(r.units)} at ${r.hospital}, ${r.city}, by ${date(r.neededBy)}. If you can donate, please answer here:`;
  if (Platform.OS !== 'web') { await Share.share({ message: `${text} ${SITE}/request/${r.id}` }); return null; }
  const url = `${window.location.origin}/request/${r.id}`;
  if (navigator.share) {
    // Closing the share sheet is not an error.
    await navigator.share({ text, url }).catch((error: Error) => { if (error.name !== 'AbortError') throw error; });
    return null;
  }
  await navigator.clipboard.writeText(`${text} ${url}`);
  return 'copied' as const;
}
