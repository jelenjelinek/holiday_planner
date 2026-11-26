// MapTiler SDK map following MapTiler's React guidance: map instance in a ref, created once, removed on unmount.
import '@maptiler/sdk/vite-worker'; // bundle the MapLibre web worker under /holiday/ instead of loading it from a CDN
import '@maptiler/sdk/style.css';
import { config, Language, Map as MtMap, MapStyle } from '@maptiler/sdk';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export interface MapPoint { lon: number; lat: number; label: string; color?: string }

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;
// Map paint needs literal colours; keep in sync with $p-blue in src/theme/_engadin-tokens.scss.
const BLUE = '#2e5be0';

export function TripMap({ points, route }: { points: MapPoint[]; route?: [number, number][] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MtMap | null>(null);
  const { i18n } = useTranslation();

  useEffect(() => {
    if (!KEY || map.current || !container.current) return;
    config.apiKey = KEY;
    const m = new MtMap({
      container: container.current,
      style: MapStyle.WINTER,
      language: i18n.language === 'cs' ? Language.CZECH : Language.ENGLISH,
      center: [10.3, 46.8],
      zoom: 5,
      // Flat trip map: no globe sky. SDK 5.0.0's space background fails to compile its shader on some GPUs.
      space: false,
      halo: false,
    });
    map.current = m;
    m.on('load', () => {
      if (route?.length) {
        m.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } } });
        m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': BLUE, 'line-width': 4 } });
      }
      if (points.length) m.addMarkers(points.map((p) => ({ lngLat: [p.lon, p.lat] as [number, number], title: p.label, innerColor: p.color ?? BLUE })));
      if (points.length > 1) {
        const lons = points.map((p) => p.lon), lats = points.map((p) => p.lat);
        m.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 60, duration: 0 });
      }
    });
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create the map once; later updates go through map.current
  }, []);

  // Follow the CZ/EN switch for map labels.
  useEffect(() => {
    map.current?.setLanguage(i18n.language === 'cs' ? Language.CZECH : Language.ENGLISH);
  }, [i18n.language]);

  if (!KEY) return <div className="trip-map d-grid bg-light text-center small" style={{ placeItems: 'center' }}>{i18n.t('trip.mapNoKey')}</div>;
  return <div ref={container} className="trip-map" />;
}
