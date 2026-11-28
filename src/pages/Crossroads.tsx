import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe, useMyParticipant, useTrip } from '../api/hooks';
import { CrossroadsScene } from '../components/sgraffito/Crossroads';
import { doorTargets } from '../lib/doors';
import { tripYear } from '../lib/tripYear';

/**
 * The landing page after sign-in, on every visit: the house with the Registration door (the questionnaire), the
 * ground-floor window signed "My trip" (it opens once registered), and the Organisers' door.
 */
export function Crossroads() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = useMe();
  const p = useMyParticipant();
  const trip = useTrip();
  if (!me.data || p.isPending) return null;
  const doors = doorTargets(me.data, p.data);
  // Registered (submitted, coming): the plaque says so, in ordinary text; before that "Allegra! / SCUOL 2027".
  const registered = !!p.data?.submittedAt && p.data.going === 'yes';
  return (
    <>
      <h1 className="visually-hidden">{t('crossroads.title')}</h1>
      <CrossroadsScene
        title={registered ? t('outro.title') : t('deco.greeting')} sub={registered ? t('outro.sub') : `${t('deco.place')} ${tripYear(trip.data?.startDate)}`}
        subCase={registered ? 'sentence' : 'caps'}
        mainSign={t('crossroads.registration')} sideSign={t('crossroads.organisers')}
        mainLabel={t('nav.questionnaire')} sideLabel={t('nav.manager')}
        // The "My trip" sign is always there; the window opens (a button) only once registered, shut and inert before.
        windowLabel={t('nav.myTrip')} onWindow={doors.window ? () => navigate(doors.window!) : undefined}
        sideLocked={!doors.side} sideLockedHint={t('crossroads.organisersOnly')}
        onMain={() => navigate(doors.main)} onSide={() => { if (doors.side) navigate(doors.side); }} />
    </>
  );
}
