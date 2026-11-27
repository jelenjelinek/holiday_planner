import { Fragment } from 'react';
import { Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { travelGroupOf } from '../../../shared/routes';
import type { Participant, RideLeg, Trip } from '../../../shared/types';
import { useMyRide, useTravelGroups } from '../../api/hooks';
import { dayAnswer } from '../questionnaire/fields';

/** Getting there: where I start, my pickup group, how I travel, the days, and my assigned rides. */
export function TravelCard({ p, trip }: { p: Participant; trip: Trip }) {
  const { t } = useTranslation();
  const ride = useMyRide();
  const groups = useTravelGroups(`${p.homePlace ?? ''}|${p.homeLon ?? ''}`);
  const group = travelGroupOf(p, trip.places);
  const mine = group && groups.data?.find((g) => g.key === group.key);
  const count = mine?.count ?? 0;
  // With people from several towns, say where they come from: "Brno 3, Olomouc 2".
  const towns = mine && mine.towns.length > 1 ? mine.towns.map((x) => `${x.name} ${x.count}`).join(', ') : '';
  // My role on the road: driving my own car, driving a rented van, or riding along.
  // A driver sees the seats as passengers + driver and how many passengers the organisers have put in the car so far.
  const free = (p.carSeats ?? 4) - 1;
  const myCar = ride.data?.to?.isDriver ? ride.data.to : null;
  const how = p.travelMode === 'car'
    ? [t('trip.privateDriver', { seats: t('q.carSeatsSplit', { count: free }) }), myCar && t('trip.passengersSoFar', { count: myCar.others.length, free })].filter(Boolean).join(' · ')
    : p.travelMode === 'ride' ? t(p.vanDriver ? 'trip.vanDriverRole' : 'trip.passenger') : '—';
  const rows: [string, string][] = [
    [t('trip.from'), p.homePlace || '—'],
    [t('trip.group'), group ? `${t(`places.${group.key}`, { defaultValue: group.name })} (${t('trip.groupPeople', { count })}${towns ? `: ${towns}` : ''})` : '—'],
    [t('trip.how'), how],
    [t('trip.arrival'), dayAnswer(t, p.arrive)],
    [t('trip.departure'), dayAnswer(t, p.depart)],
  ];
  return (
    <Card body className="h-100">
      <h2 className="h5">{t('trip.gettingThere')}</h2>
      <dl className="row mb-2">
        {rows.map(([k, v]) => <Fragment key={k}><dt className="col-5">{k}</dt><dd className="col-7">{v}</dd></Fragment>)}
      </dl>
      <div className="trip-rides">
        <Leg title={t('trip.rideTo')} leg={ride.data?.to ?? null} />
        <Leg title={t('trip.rideBack')} leg={ride.data?.back ?? null} />
      </div>
      <Link to="/questionnaire?step=travel" className="small">{t('trip.change')}</Link>
    </Card>
  );
}

function Leg({ title, leg }: { title: string; leg: RideLeg | null }) {
  const { t } = useTranslation();
  return (
    <div className="trip-ride">
      <div className="fw-semibold">{title}</div>
      {leg ? (
        <>
          <div>{leg.name}{leg.departs && <> · {leg.departs}</>}</div>
          <div className="small">{leg.isDriver ? t('trip.youDrive') : leg.driver ? t('trip.driver', { name: leg.driver }) : ''}</div>
          {leg.others.length > 0 && <div className="small">{t('trip.with', { names: leg.others.join(', ') })}</div>}
        </>
      ) : <div className="small">{t('trip.rideNotYet')}</div>}
    </div>
  );
}
