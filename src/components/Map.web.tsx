import { useEffect, useRef, useState } from 'react';
import { fitKey, type MapProps } from './map-types';

export function Map(props: MapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const fitted = useRef('');
  const select = useRef(props.onSelect);
  useEffect(() => { select.current = props.onSelect; });
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const message = JSON.parse(event.data);
      if (message.type === 'ready') { fitted.current = ''; setReady(true); }
      if (message.type === 'select') select.current?.(message.id);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);
  const key = fitKey(props);
  const content = JSON.stringify({ type: 'set', me: props.me, radius: props.radius, markers: props.markers, selected: props.selected });
  useEffect(() => {
    if (!ready) return;
    const fit = fitted.current !== key;
    fitted.current = key;
    frame.current?.contentWindow?.postMessage(JSON.stringify({ ...JSON.parse(content), fit }), window.location.origin);
  }, [ready, content, key]);
  return <iframe ref={frame} src="/map.html" title="Map" style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
}
