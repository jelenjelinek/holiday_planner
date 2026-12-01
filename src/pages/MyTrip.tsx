import { Button, Card, Col, Row } from 'react-bootstrap';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMyParticipant, usePeople, useTrip } from '../api/hooks';
import { lazy, Suspense } from 'react';
import { ChunkBoundary } from '../components/ChunkBoundary';
import type { MapPoint } from '../components/TripMap';
import { BaroqueWindow, ScrollCorners } from '../components/sgraffito/Baroque';
import { routeFrom, routingStops, type RouteStop } from '../../shared/routes';
import { HOUSE } from '../lib/house';
import { MAPTILER_OFFICE, viaOffice } from '../../shared/office';
import { roadRoute, type RoadStop } from '../lib/roadRoute';
import { startGroup } from '../../shared/startPlaces';
import { RoomCard } from './mytrip/RoomCard';
import { TravelCard } from './mytrip/TravelCard';
import { FoodCard } from './mytrip/FoodCard';
import { DateLine, Plaque } from '../components/sgraffito/Ornaments';
import { useSubmitFade } from '../components/SubmitFade';
import { placeName } from '../lib/placeName';

// The map library is large; load it only when this page shows a map.
const TripMap = lazy(() => import('../components/TripMap').then((m) => ({ default: m.TripMap })));

export function MyTrip() {
  const { t } = useTranslation();
  const trip = useTrip();
  const me = useMyParticipant();
  const people = usePeople();
  const fade = useSubmitFade();
  if (!trip.data || !me.data) return null;
  const p = me.data;
  // Not coming: no trip to show, only the way back to the answer.
  if (p.going && p.going !== 'yes') {
    return (
      <Card body className="text-center p-4">
        <p>{t('trip.notComing')}</p>
        <Link className="btn btn-outline-primary align-self-center" to="/questionnaire?step=attend">{t('trip.changeAnswer')}</Link>
      </Card>
    );
  }
  if (!p.going) {
    return (
      <Card body className="text-center p-4">
        <p>{t('trip.notYet')}</p>
        <Link className="btn btn-primary align-self-center" to="/questionnaire">{t('trip.start')}</Link>
      </Card>
    );
  }
  // On the map the trip ends at the house, not the centre of Scuol.
  const points: MapPoint[] = [{ lon: HOUSE.lon, lat: HOUSE.lat, label: 'Chasa Plan Grond, Scuol', color: '#6a43c2' /* $p-purple */ }];
  if (p.homeLon != null && p.homeLat != null) points.push({ lon: p.homeLon, lat: p.homeLat, label: p.homePlace ?? t('trip.home') });
  // The pickup group's town, when it is not where I start.
  const group = startGroup(p, trip.data.places);
  const home = p.homeLon != null && p.homeLat != null ? { lon: p.homeLon, lat: p.homeLat } : undefined;
  // The road to Scuol from my travel group (main stops), starting at my own place when that is elsewhere.
  const direct = (group && group.lon != null && group.lat != null ? routeFrom({ key: group.key, name: group.name, lon: group.lon, lat: group.lat }, trip.data.places) : [])
    .map((s) => (s.key === 'scuol' ? { ...s, ...HOUSE } : s));
  // A drive that comes near Brno goes through the MapTiler office (instead of the Brno stop).
  const stops = viaOffice(direct, home);
  const office = stops !== direct;
  // The pickup town, unless the office has taken the place of the Brno stop.
  if (group?.km && group.lon != null && group.lat != null && !(office && group.key === 'brno')) points.push({ lon: group.lon, lat: group.lat, label: t('trip.groupPoint', { name: group.name }), color: '#2e5be0' /* $p-blue */ });
  if (office) points.push({ lon: MAPTILER_OFFICE.lon, lat: MAPTILER_OFFICE.lat, label: t('places.office'), color: '#2e5be0' /* $p-blue */ });
  const withHome = (list: RouteStop[]) => {
    const line: [number, number][] = list.map((s) => [s.lon, s.lat]);
    if (line.length && home && (home.lon !== line[0]![0] || home.lat !== line[0]![1])) line.unshift([home.lon, home.lat]);
    return line;
  };
  const route = withHome(stops);

  return (
    <Row className="g-3">
      <h1 className="visually-hidden">{t('trip.title')}</h1>
      <Col md={12}>
        <Card body className="sg-house-card sg-scrolled">
          <ScrollCorners />
          <BaroqueWindow size={118} />
          <Plaque as="h2" sub={t('deco.houseWhere')}>{t('deco.house')}</Plaque>
          <p className="sg-house-lead mb-0">{t('deco.houseLead')}</p>
          <DateLine text={`AD${trip.data.startDate.slice(0, 4)}`} />
        </Card>
      </Col>
      <Col md={6}><TravelCard p={p} trip={trip.data} /></Col>
      <Col md={6}><RoomCard trip={trip.data} people={people.data ?? {}} /></Col>
      {/* The map shares its row with food & kitchen, so the kitchen duties are visible without scrolling far. */}
      <Col md={7}><RouteMap points={points} route={route} stops={stops} direct={office ? { route: withHome(direct), stops: direct } : undefined} onExit={() => fade(t('m.exitFade'))} /></Col>
      <Col md={5}><FoodCard p={p} trip={trip.data} people={people.data ?? {}} /></Col>
    </Row>
  );
}

/**
 * Where to route on real roads: my own place (when the stops do not start there), then the pickup towns and meeting
 * places only; towns we just pass stay on the motorway (no detour into the centre).
 */
const viaPoints = (route: [number, number][], stops: RouteStop[]): RoadStop[] => [
  ...route.slice(0, route.length - stops.length).map(([lon, lat]) => ({ lon, lat })),
  ...routingStops(stops).map(({ lon, lat, pass, heading }) => ({ lon, lat, pass, heading })),
];

/** The map with my road to Scuol, snapped to real roads; straight segments between the stops until then (or without a key). */
function RouteMap({ points, route, stops, direct, onExit }: {
  points: MapPoint[]; route: [number, number][]; stops: RouteStop[];
  /** The same drive without the office, when it goes through the office: to say how much the detour adds. */
  direct?: { route: [number, number][]; stops: RouteStop[] };
  /** Exit: back to the house (in the card's bottom-left corner, under the map, like the other cards' links). */
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const via = viaPoints(route, stops);
  const directVia = direct ? viaPoints(direct.route, direct.stops) : [];
  const road = useQuery({ queryKey: ['road', via], queryFn: ({ signal }) => roadRoute(via, signal), enabled: via.length > 1, staleTime: Infinity, retry: 1 });
  const directRoad = useQuery({ queryKey: ['road', directVia], queryFn: ({ signal }) => roadRoute(directVia, signal), enabled: directVia.length > 1, staleTime: Infinity, retry: 1 });
  const extra = road.data && directRoad.data
    ? { km: Math.max(0, road.data.km - directRoad.data.km), minutes: Math.max(0, Math.round((road.data.hours - directRoad.data.hours) * 60)) } : null;
  const line = road.data?.line.length ? road.data.line : route;
  const stopName = (s: RouteStop) => placeName(t, s);
  return (
    <Card className="h-100">
      <Card.Body className="d-flex flex-column">
      <h2 className="h5">{t('trip.map')}</h2>
      <ChunkBoundary fallback={(reload) => (
        <div className="trip-map d-grid text-center small" style={{ placeItems: 'center' }}>
          <div>{t('trip.mapFailed')} <button type="button" className="btn btn-link btn-sm" onClick={reload}>{t('common.reload')}</button></div>
        </div>
      )}>
        <Suspense fallback={<div className="trip-map bg-light" />}><TripMap points={points} route={line} /></Suspense>
      </ChunkBoundary>
      {stops.length > 0 && (
        <p className="small mt-2 mb-0">
          <span className="fw-semibold">{t('trip.route')}:</span> {stops.map(stopName).join(' → ')}
          {road.data && <> · {t('trip.distance', { km: road.data.km, hours: Math.floor(road.data.hours), minutes: Math.round((road.data.hours % 1) * 60) })}</>}
          {extra && <> ({t(extra.minutes > 0 ? 'trip.officeDetour' : 'trip.officeDetourKm', extra)})</>}
        </p>
      )}
      {/* The card's bottom-left corner, below the map (never over its logo and attribution), like the other cards'
          "Change in the questionnaire": Exit, back to the house with the same fade as on Review, in the dark ink of the managers' Exit. */}
      <div className="mt-auto pt-3"><Button variant="secondary" onClick={onExit}>{t('q.exit')}</Button></div>
      </Card.Body>
    </Card>
  );
}

