import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { useMe, useMyParticipant, useTrip } from '../api/hooks';
import { CrossroadsScene } from '../components/sgraffito/Crossroads';
import { doorTargets } from '../lib/doors';
import { tripYear } from '../lib/tripYear';

/** The landing page after sign-in, on every visit: the house with a door for attendees and one for the organisers. */
export function Crossroads() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Just registered (from the questionnaire): the plaque says so.
  const registered = !!(useLocation().state as { registered?: boolean } | null)?.registered;
  const me = useMe();
  const p = useMyParticipant();
  const trip = useTrip();
  if (!me.data || p.isPending) return null;
  const doors = doorTargets(me.data, p.data);
  return (
    <>
      <h1 className="visually-hidden">{t('crossroads.title')}</h1>
      <CrossroadsScene
        title={registered ? t('outro.title') : t('deco.greeting')} sub={registered ? t('outro.sub') : `${t('deco.place')} ${tripYear(trip.data?.startDate)}`}
        mainSign={t('crossroads.registration')} sideSign={t('crossroads.organisers')}
        mainLabel={t(doors.main === '/my-trip' ? 'nav.myTrip' : 'nav.questionnaire')} sideLabel={t('nav.manager')}
        sideLocked={!doors.side} sideLockedHint={t('crossroads.organisersOnly')}
        onMain={() => navigate(doors.main)} onSide={() => { if (doors.side) navigate(doors.side); }} />
    </>
  );
}
