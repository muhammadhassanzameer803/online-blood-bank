export type Marker = { id: string; lat: number; lng: number; kind: 'donor' | 'request' | 'critical' | 'bank' | 'hospital'; label: string; title: string };
export type MapProps = { me?: { lat: number; lng: number }; radius?: number; markers: Marker[]; selected?: string | null; onSelect?: (id: string) => void };
/** Refit the view only when the places change, not when one is selected. */
export const fitKey = ({ me, radius, markers }: MapProps) => JSON.stringify([me, radius, markers.filter((m) => m.kind !== 'hospital').map((m) => m.id)]);
