/**
 * The map, shared by the website (in an iframe) and the phone app (in a WebView).
 * It is told what to draw with { type: 'set', ... } and answers { type: 'ready' } or { type: 'select', id }.
 * It has to be a real page of this site: OpenStreetMap needs to know which site asks for its tiles.
 */
(() => {
  const COLORS = { donor: '#D81E4A', request: '#D81E4A', critical: '#A30D31', bank: '#0B7A69', hospital: '#5B4A66' };
  const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([30.4, 69.4], 5);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  const pins = new Map();
  let selected = null;

  const send = (message) => {
    const text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else if (window.parent !== window) window.parent.postMessage(text, window.location.origin);
  };

  function icon({ kind, label }) {
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = '<svg viewBox="0 0 38 48"><path d="M19 47C19 47 1 30 1 18a18 17 0 0 1 36 0C37 30 19 47 19 47Z" stroke="#fff" stroke-width="2"/></svg><span></span>';
    el.querySelector('path').setAttribute('fill', COLORS[kind] || COLORS.donor);
    el.querySelector('span').textContent = label;
    const small = kind === 'hospital' || kind === 'bank';
    const size = small ? [28, 36] : [38, 48];
    el.style.width = `${size[0]}px`;
    el.style.height = `${size[1]}px`;
    return L.divIcon({ html: el, className: '', iconSize: size, iconAnchor: [size[0] / 2, size[1]] });
  }

  function highlight() {
    pins.forEach((marker, id) => {
      const el = marker.getElement();
      if (el) el.firstChild.classList.toggle('on', id === selected);
      marker.setZIndexOffset(id === selected ? 1000 : 0);
    });
  }

  function set({ me, radius, markers = [], selected: chosen = null, fit }) {
    layer.clearLayers();
    pins.clear();
    selected = chosen;
    const bounds = L.latLngBounds([]);
    if (me) {
      L.marker([me.lat, me.lng], { icon: L.divIcon({ className: 'me', iconSize: [18, 18] }), interactive: false, keyboard: false }).addTo(layer);
      bounds.extend([me.lat, me.lng]);
      if (radius) L.circle([me.lat, me.lng], { radius: radius * 1000, color: '#2B1036', weight: 1, opacity: .35, fillOpacity: .04, interactive: false }).addTo(layer);
    }
    // People are stored at rounded positions, so several can share one point: fan them out.
    const seen = new Map();
    markers.forEach((item) => {
      const key = `${item.lat},${item.lng}`;
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      const spread = n && 0.0022 * Math.sqrt(n);
      const at = [item.lat + spread * Math.cos(n * 2.4), item.lng + spread * Math.sin(n * 2.4)];
      const marker = L.marker(at, { icon: icon(item), title: item.title || '', alt: item.title || '' }).addTo(layer);
      marker.on('click', () => { selected = item.id; highlight(); send({ type: 'select', id: item.id }); });
      pins.set(item.id, marker);
      if (item.kind !== 'hospital') bounds.extend(at);
    });
    highlight();
    if (fit && bounds.isValid()) map.fitBounds(bounds.pad(.15), { maxZoom: 13, animate: false });
  }

  function receive(event) {
    // On the website, listen only to the page that holds this frame.
    if (!window.ReactNativeWebView && (event.origin !== window.location.origin || event.source !== window.parent)) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'set') set(message);
    if (message.type === 'focus' && pins.has(message.id)) {
      selected = message.id;
      map.setView(pins.get(message.id).getLatLng(), Math.max(map.getZoom(), 13));
      highlight();
    }
  }
  window.addEventListener('message', receive);
  document.addEventListener('message', receive); // Android WebView
  new ResizeObserver(() => map.invalidateSize()).observe(document.getElementById('map'));
  send({ type: 'ready' });
})();
