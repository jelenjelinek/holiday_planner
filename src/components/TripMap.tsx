// MapTiler SDK map following MapTiler's React guidance: map instance in a ref, created once, removed on unmount.
import '@maptiler/sdk/vite-worker'; // bundle the MapLibre web worker under /holiday/ instead of loading it from a CDN
import '@maptiler/sdk/style.css';
import { config, FullscreenControl, Language, Map as MtMap, MapStyle, type IControl } from '@maptiler/sdk';
import { useEffect, useRef, useState } from 'react';
import { Button, ButtonGroup } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { HOUSE } from '../lib/house';

export interface MapPoint { lon: number; lat: number; label: string; color?: string }

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;
// Map paint needs literal colours; keep in sync with $p-blue in src/theme/_engadin-tokens.scss.
const BLUE = '#2e5be0';

/** Map styles to switch between: winter first (the trip's look), then streets and satellite (hybrid: imagery with roads and names). */
const STYLES = [
  { id: 'winter', style: MapStyle.WINTER },
  { id: 'streets', style: MapStyle.STREETS },
  { id: 'satellite', style: MapStyle.HYBRID },
] as const;
type StyleId = (typeof STYLES)[number]['id'];

/**
 * Full screen for the map and its style switcher. Uses the browser's full screen where allowed; where the browser
 * refuses it (some embedded or locked-down browsers), the map fills the window instead (Esc or the button leaves).
 */
class TripFullscreen extends FullscreenControl {
  private pending = false;
  private timer = 0;
  private titles = { enter: '', exit: '' };

  /** Button titles in the app language (MapLibre's own strings would need a new map to change language). */
  setTitles(enter: string, exit: string) {
    this.titles = { enter, exit };
    if (this._fullscreenButton) this._updateTitle();
  }
  _getTitle() { return this._isFullscreen() ? this.titles.exit : this.titles.enter; }

  _requestFullscreen() {
    if (this._pseudo || !this._container.requestFullscreen) { super._requestFullscreen(); return; }
    if (this.pending) return; // a second click while the browser has not answered yet
    this.pending = true;
    let filled = false;
    const fillWindow = () => {
      this.pending = false;
      // Nothing to do when the map is gone, or already full screen (real, or the fallback).
      if (filled || !this._map || this._fullscreen || document.fullscreenElement) return;
      filled = true; this._pseudo = true; this._togglePseudoFullScreen();
    };
    // Some embedded browsers neither grant nor refuse the request: give it a moment, then fill the window.
    this.timer = window.setTimeout(fillWindow, 1000);
    this._container.requestFullscreen().then(() => {
      window.clearTimeout(this.timer);
      this.pending = false;
      if (!filled || !this._map) return;
      // Granted after the fallback took over: drop the fallback and stay in real full screen (the control already
      // counts as "full screen", so only the window-filling class and mode go).
      this._container.classList.remove('maplibregl-pseudo-fullscreen');
      this._pseudo = false;
      this._map.resize();
    }, () => { window.clearTimeout(this.timer); fillWindow(); });
  }

  onRemove() {
    window.clearTimeout(this.timer);
    super.onRemove();
  }
}

/** A map button (same look as the zoom and full screen buttons) that zooms out to show the whole route. */
class FitRouteControl implements IControl {
  private box?: HTMLDivElement;
  private button?: HTMLButtonElement;
  constructor(private title: string, private fit: () => void) {}
  setTitle(title: string) {
    this.title = title;
    this.button?.setAttribute('title', title);
    this.button?.setAttribute('aria-label', title);
  }
  onAdd() {
    this.box = document.createElement('div');
    this.box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    const b = (this.button = document.createElement('button'));
    b.type = 'button';
    b.className = 'trip-map-fit';
    b.title = this.title;
    b.setAttribute('aria-label', this.title);
    // Four corners of a frame: "show everything". Drawn in currentColor, so it follows the control's text colour.
    b.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/><circle cx="10" cy="10" r="1.6" fill="currentColor" stroke="none"/></svg>';
    b.addEventListener('click', this.fit);
    this.box.appendChild(b);
    return this.box;
  }
  onRemove() { this.box?.remove(); }
}

/** Zoom to show every point and the whole route. */
function fitAll(m: MtMap, points: MapPoint[], route: [number, number][] | undefined, duration: number) {
  const all = [...points.map((p) => [p.lon, p.lat] as [number, number]), ...(route ?? [])];
  // Only one place (no start place yet): the button zooms to it; the first view keeps the overview.
  if (all.length === 1 && duration > 0) { m.easeTo({ center: all[0]!, zoom: 12, duration }); return; }
  if (all.length < 2) return;
  const lons = all.map((c) => c[0]), lats = all.map((c) => c[1]);
  m.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 60, duration });
}

export function TripMap({ points, route }: { points: MapPoint[]; route?: [number, number][] }) {
  const container = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const map = useRef<MtMap | null>(null);
  const loaded = useRef(false);
  const routeRef = useRef(route);
  routeRef.current = route;
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const { t, i18n } = useTranslation();
  const [styleId, setStyleId] = useState<StyleId>('winter');
  const controls = useRef<{ full: TripFullscreen; fit: FitRouteControl } | null>(null);

  useEffect(() => {
    if (!KEY || map.current || !container.current || !wrap.current) return;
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
    // Fullscreen takes the wrapper, not just the map canvas, so the style switcher comes along.
    const full = new TripFullscreen({ container: wrap.current });
    full.setTitles(t('trip.mapFullscreen'), t('trip.mapFullscreenExit'));
    const fit = new FitRouteControl(t('trip.mapFitRoute'), () => fitAll(m, pointsRef.current, routeRef.current, 600));
    m.addControl(full, 'top-right');
    m.addControl(fit, 'top-right');
    controls.current = { full, fit };
    // Esc leaves the window-filling fallback too (the browser handles Esc for real full screen).
    const el = wrap.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && el.classList.contains('maplibregl-pseudo-fullscreen')) el.querySelector<HTMLButtonElement>('.maplibregl-ctrl-shrink')?.click();
    };
    document.addEventListener('keydown', onKey);
    map.current = m;
    m.on('load', () => {
      loaded.current = true;
      drawRoute(m, routeRef.current);
      if (points.length) m.addMarkers(points.map((p) => ({ lngLat: [p.lon, p.lat] as [number, number], title: p.label, innerColor: p.color ?? BLUE })));
      fitAll(m, points, routeRef.current, 0);
    });
    return () => { document.removeEventListener('keydown', onKey); m.remove(); map.current = null; controls.current = null; loaded.current = false; };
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

  // Follow the CZ/EN switch for map labels and the map buttons' titles.
  useEffect(() => {
    map.current?.setLanguage(i18n.language === 'cs' ? Language.CZECH : Language.ENGLISH);
    controls.current?.full.setTitles(t('trip.mapFullscreen'), t('trip.mapFullscreenExit'));
    controls.current?.fit.setTitle(t('trip.mapFitRoute'));
  }, [i18n.language, t]);

  if (!KEY) return <div className="trip-map d-grid bg-light text-center small" style={{ placeItems: 'center' }}>{i18n.t('trip.mapNoKey')}</div>;
  return (
    <div ref={wrap} className="trip-map-wrap">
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

