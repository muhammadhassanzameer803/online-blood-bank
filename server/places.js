/** Blood banks and hospitals from OpenStreetMap, through the free Overpass service. */
const logger = require('./logger');

const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const cache = new Map();
const DAY = 86400_000;

/** lat and lng are rounded to about 11 km, so neighbours share one lookup and no exact position leaves the server. */
module.exports = async function nearbyPlaces(lat, lng) {
  const key = `${lat},${lng}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.places;

  const around = `(around:20000,${lat},${lng})`;
  const query = `[out:json][timeout:8];(nwr["healthcare"="blood_donation"]${around};nwr["healthcare"="blood_bank"]${around};nwr["amenity"="blood_bank"]${around};)->.b;.b out center tags 60;nwr["amenity"="hospital"]["name"]${around};out center tags 80;`;
  for (const server of SERVERS) {
    try {
      const response = await fetch(server, {
        method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(9_000),
        headers: { 'User-Agent': 'BloodConnect/2.0 (student project)' }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { elements } = await response.json();
      const places = elements.map(({ type, id, tags = {}, lat: y, lon: x, center }) => ({
        id: `${type}/${id}`, name: tags['name:en'] || tags.name || 'Blood bank',
        kind: tags.amenity === 'hospital' ? 'hospital' : 'bank',
        lat: y ?? center?.lat, lng: x ?? center?.lon, phone: tags.phone || tags['contact:phone'] || null
      })).filter((place) => place.lat && place.lng);
      if (cache.size > 200) cache.clear();
      cache.set(key, { places, until: Date.now() + DAY });
      return places;
    } catch (error) {
      logger.warn('Overpass lookup failed', { server, message: error.message });
    }
  }
  return hit ? hit.places : [];
};
