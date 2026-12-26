import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { SITE } from '@/lib/api';
import { color } from '@/lib/theme';
import { fitKey, type MapProps } from './map-types';
import { Empty } from './ui';

/** The same Leaflet page the website uses, loaded from the site so OpenStreetMap can see who asks for its tiles. */
export function Map(props: MapProps) {
  const view = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const fitted = useRef('');
  const key = fitKey(props);
  const content = JSON.stringify({ type: 'set', me: props.me, radius: props.radius, markers: props.markers, selected: props.selected });
  useEffect(() => {
    if (!ready) return;
    const fit = fitted.current !== key;
    fitted.current = key;
    view.current?.postMessage(JSON.stringify({ ...JSON.parse(content), fit }));
  }, [ready, content, key]);
  return (
    <WebView<object> ref={view} source={{ uri: `${SITE}/map.html` }} style={{ flex: 1, backgroundColor: color.wash }} nestedScrollEnabled
      onMessage={(event) => {
        const message = JSON.parse(event.nativeEvent.data);
        if (message.type === 'ready') { fitted.current = ''; setReady(true); }
        if (message.type === 'select') props.onSelect?.(message.id);
      }}
      onShouldStartLoadWithRequest={({ url }) => { if (url.startsWith(`${SITE}/map`)) return true; Linking.openURL(url).catch(() => {}); return false; }}
      renderError={() => <Empty icon="wifi-off" title="The map needs internet" text="The list still shows everyone who was found." />} />
  );
}
