import { Card, Col, Row } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMyParticipant, useTrip } from '../api/hooks';
import { lazy, Suspense } from 'react';
import { ChunkBoundary } from '../components/ChunkBoundary';
import type { MapPoint } from '../components/TripMap';
import { BaroqueWindow, ScrollCorners } from '../components/sgraffito/Baroque';
import { DateLine, Plaque } from '../components/sgraffito/Ornaments';

// The map library is large; load it only when this page shows a map.
const TripMap = lazy(() => import('../components/TripMap').then((m) => ({ default: m.TripMap })));

export function MyTrip() {
  const { t } = useTranslation();
  const trip = useTrip();
  const me = useMyParticipant();
  if (!trip.data || !me.data) return null;
  const p = me.data;
  if (!p.going) {
    return (
      <Card body className="text-center p-4">
        <p>{t('trip.notYet')}</p>
        <Link className="btn btn-primary align-self-center" to="/questionnaire">{t('trip.start')}</Link>
      </Card>
    );
  }
  const scuol = trip.data.places.scuol!;
  const points: MapPoint[] = [{ lon: scuol.lon, lat: scuol.lat, label: 'Scuol', color: '#6a43c2' /* $p-purple */ }];
  if (p.homeLon != null && p.homeLat != null) points.push({ lon: p.homeLon, lat: p.homeLat, label: p.homePlace ?? t('trip.home') });

  return (
    <Row className="g-3">
      <Col md={12}>
        <Card body className="sg-house-card sg-scrolled">
          <ScrollCorners />
          <BaroqueWindow size={118} />
          <div className="sg-house-text">
            <Plaque as="h2" sub={t('deco.houseWhere')}>{t('deco.house')}</Plaque>
            <p className="mb-0">{t('deco.houseLead')}</p>
          </div>
          <DateLine text={`AD${trip.data.startDate.slice(0, 4)}`} />
        </Card>
      </Col>
      <Col md={5}>
        <Card body>
          <h1 className="h3">{t('trip.title')}</h1>
          <dl className="row mb-0">
            <dt className="col-5">{t('q.going')}</dt><dd className="col-7">{t(`q.${p.going}`)}</dd>
            <dt className="col-5">{t('q.arrive')}</dt><dd className="col-7">{p.arrive ? t(`days.${p.arrive}`) : '—'}</dd>
            <dt className="col-5">{t('q.depart')}</dt><dd className="col-7">{p.depart === 'own' ? t('q.departOwn') : p.depart ? t(`days.${p.depart}`) : '—'}</dd>
            <dt className="col-5">{t('q.activities')}</dt><dd className="col-7">{p.activities.map((a) => t(`activities.${a}`)).join(', ') || '—'}</dd>
          </dl>
        </Card>
      </Col>
      <Col md={7}>
        <Card body>
          <h2 className="h5">{t('trip.map')}</h2>
          <ChunkBoundary fallback={(reload) => (
            <div className="trip-map d-grid text-center small" style={{ placeItems: 'center' }}>
              <div>{t('trip.mapFailed')} <button type="button" className="btn btn-link btn-sm" onClick={reload}>{t('common.reload')}</button></div>
            </div>
          )}>
            <Suspense fallback={<div className="trip-map bg-light" />}><TripMap points={points} /></Suspense>
          </ChunkBoundary>
        </Card>
      </Col>
    </Row>
  );
}
