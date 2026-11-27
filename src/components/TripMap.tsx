// MapTiler SDK map following MapTiler's React guidance: map instance in a ref, created once, removed on unmount.
import '@maptiler/sdk/vite-worker'; // bundle the MapLibre web worker under /holiday/ instead of loading it from a CDN
import '@maptiler/sdk/style.css';
import { config, Language, Map as MtMap, MapStyle } from '@maptiler/sdk';
import { useEffect, useRef, useState } from 'react';
import { Button, ButtonGroup } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { HOUSE } from '../lib/house';

export interface MapPoint { lon: number; lat: number; label: string; color?: string }

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;
// Map paint needs literal colours; keep in sync with $p-blue in src/theme/_engadin-tokens.scss.
const BLUE = '#2e5be0';

/** Map styles to switch between: winter first (the trip's look), then streets and satellite. */
const STYLES = [
  { id: 'winter', style: MapStyle.WINTER },
  { id: 'streets', style: MapStyle.STREETS },
  { id: 'satellite', style: MapStyle.SATELLITE },
] as const;
type StyleId = (typeof STYLES)[number]['id'];

export function TripMap({ points, route }: { points: MapPoint[]; route?: [number, number][] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MtMap | null>(null);
  const loaded = useRef(false);
  const routeRef = useRef(route);
  routeRef.current = route;
  const { t, i18n } = useTranslation();
  const [styleId, setStyleId] = useState<StyleId>('winter');

  useEffect(() => {
    if (!KEY || map.current || !container.current) return;
    config.apiKey = KEY;
    const m = new MtMap({
      container: container.current,
      style: MapStyle.WINTER,
      language: i18n.language === 'cs' ? Language.CZECH : Language.ENGLISH,
      center: [HOUSE.lon, HOUSE.lat], // until the view fits the route
      zoom: 5,
      // Flat trip map: no globe sky. SDK 5.0.0's space background fails to compile its shader on some GPUs.
      space: false,
      halo: false,
    });
    map.current = m;
    m.on('load', () => {
      loaded.current = true;
      drawRoute(m, routeRef.current);
      if (points.length) m.addMarkers(points.map((p) => ({ lngLat: [p.lon, p.lat] as [number, number], title: p.label, innerColor: p.color ?? BLUE })));
      const all = [...points.map((p) => [p.lon, p.lat] as [number, number]), ...(routeRef.current ?? [])];
      if (all.length > 1) {
        const lons = all.map((c) => c[0]), lats = all.map((c) => c[1]);
        m.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 60, duration: 0 });
      }
    });
    return () => { m.remove(); map.current = null; loaded.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create the map once; later updates go through map.current
  }, []);

  // Switch style; a new style drops our route layer, so draw it again once the style has loaded (markers stay).
  const switchStyle = (id: StyleId) => {
    const m = map.current;
    if (!m || id === styleId) return;
    setStyleId(id);
    m.once('style.load', () => drawRoute(m, routeRef.current));
    m.setStyle(STYLES.find((s) => s.id === id)!.style);
  };

  // The route can arrive later (road geometry is fetched after the page renders): redraw it when it changes.
  useEffect(() => {
    if (map.current && loaded.current) drawRoute(map.current, route);
  }, [route]);

  // Follow the CZ/EN switch for map labels.
  useEffect(() => {
    map.current?.setLanguage(i18n.language === 'cs' ? Language.CZECH : Language.ENGLISH);
  }, [i18n.language]);

  if (!KEY) return <div className="trip-map d-grid bg-light text-center small" style={{ placeItems: 'center' }}>{i18n.t('trip.mapNoKey')}</div>;
  return (
    <div className="trip-map-wrap">
      <div ref={container} className="trip-map" />
      <ButtonGroup size="sm" className="trip-map-styles" aria-label={t('trip.mapStyle')}>
        {STYLES.map((s) => (
          <Button key={s.id} variant={styleId === s.id ? 'primary' : 'light'} aria-pressed={styleId === s.id} onClick={() => switchStyle(s.id)}>
            {t(`trip.style.${s.id}`)}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
}

/** Draw or update the route line. */
function drawRoute(m: MtMap, route: [number, number][] | undefined) {
  if (!route?.length) return;
  const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: route } };
  const source = m.getSource('route') as { setData?: (d: typeof data) => void } | undefined;
  if (source?.setData) { source.setData(data); return; }
  m.addSource('route', { type: 'geojson', data });
  m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': BLUE, 'line-width': 4, 'line-opacity': 0.85 } });
}

