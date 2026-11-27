import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Stack } from 'react-bootstrap';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';
import { ACTIVITIES, ARRIVE, GOING, SKIPASS_DAYS } from '../../shared/constants';
import type { ParticipantPatch } from '../../shared/schema';
import { useMe, useMyParticipant, usePeople, useSaveParticipant, useStartOver, useSubmit, useTrip } from '../api/hooks';
import { Choice, dayAnswer, skipassAnswer } from './questionnaire/fields';
import { FoodStep } from './questionnaire/FoodStep';
import { GearStep } from './questionnaire/GearStep';
import { ReviewStep } from './questionnaire/ReviewStep';
import { SleepStep } from './questionnaire/SleepStep';
import { TravelStep } from './questionnaire/TravelStep';
import { FlowerVase, SatorKnot } from '../components/sgraffito/Baroque';
import { errorText } from '../lib/errors';
import { DateLine, Hexafoil, Plaque, SunRosette } from '../components/sgraffito/Ornaments';

const STEPS = ['attend', 'travel', 'food', 'sleep', 'gear', 'review'] as const;

export function Questionnaire() {
  const { t, i18n } = useTranslation();
  const user = useMe();
  const trip = useTrip();
  const me = useMyParticipant();
  const people = usePeople();
  const save = useSaveParticipant();
  const submit = useSubmit();
  const [justSubmitted, setJustSubmitted] = useState(false);
  // After submitting, glide up to the "Registered" banner that appears at the top (instantly if motion is reduced).
  const submitAndShow = () => submit.mutate(undefined, {
    onSuccess: () => {
      setJustSubmitted(true);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })));
    },
  });
  const startOver = useStartOver();
  // ?step=travel (or another step name) opens that step, e.g. from the "Change" links on My trip.
  const [params] = useSearchParams();
  const urlStep = STEPS.indexOf(params.get('step') as (typeof STEPS)[number]);
  const [step, setStep] = useState<number | null>(urlStep >= 0 ? urlStep : null);
  // Follow ?step= on every navigation, also a repeated click on the same link (the location key changes each time).
  const location = useLocation();
  useEffect(() => {
    if (urlStep >= 0) { setStep(urlStep); window.scrollTo({ top: 0 }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per navigation, not per render
  }, [location.key]);
  if (!me.data || !trip.data) return null;
  const p = me.data;
  const current = step ?? Math.min(p.step, STEPS.length - 1);
  // Attendees can edit only while registration is open; managers always (the API enforces the same rule).
  const locked = trip.data.registration !== 'open' && !user.data?.isManager;
  const set = (patch: ParticipantPatch) => save.save(patch);
  // Moving between steps is remembered on the server only when the person can edit (no failing saves when locked).
  const go = (i: number) => { setStep(i); if (!locked) save.save({ step: i }); };
  const progress = ((current + (p.submittedAt ? 1 : 0)) / STEPS.length) * 100;

  return (
    <Stack gap={3}>
      <Card body>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h1 className="h3 mb-0 sg-plain">{t('app.tagline')}</h1>
          <Badge bg={trip.data.registration === 'open' ? 'success' : 'secondary'}>{t(`reg.${trip.data.registration}`)}</Badge>
        </div>
        <div className="sg-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <span className="sg-progress-track" />
          <span className="sg-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <ol className="sg-steps">
          {STEPS.map((s, i) => {
            const done = i < current || !!p.submittedAt;
            return (
              <li key={s} className={done ? 'done' : undefined}>
                <button type="button" className={i === current ? 'current' : done ? 'done' : undefined} aria-current={i === current ? 'step' : undefined} onClick={() => go(i)}>
                  {i === current ? <SunRosette size={34} /> : <Hexafoil size={34} filled={done} />}
                  {t(`q.steps.${s}`)}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      {locked && (
        <Alert variant="info">
          {trip.data.registration === 'scheduled'
            ? t('q.lockedSoon', { date: new Date(trip.data.registrationOpens).toLocaleString(i18n.language, { dateStyle: 'long', timeStyle: 'short' }) })
            : t('q.lockedClosed')}
        </Alert>
      )}
      {p.submittedAt && (
        <div className={`sg-vine-frame sg-registered ${justSubmitted ? 'sg-registered-new' : ''}`} role="status">
          {/* One row, every item centred on the banner's horizontal midline. */}
          <FlowerVase size={104} polychrome />
          <Plaque sub={t('deco.registeredSub')}>{t('deco.registered')}</Plaque>
          <p className="sg-registered-text mb-0"><Trans i18nKey="q.submitted" components={{ trip: <Link to="/my-trip" /> }} /></p>
          <DateLine text={`AD${new Date(p.submittedAt).getFullYear()}`} />
        </div>
      )}

      <Card body>
        <h2 className="h4">{t(`q.steps.${STEPS[current]}`)}</h2>
        <fieldset disabled={locked}>
          {STEPS[current] === 'attend' ? (
            <Stack gap={3}>
              <Choice label={t('q.going')} value={p.going} options={GOING.map((v) => [v, t(`q.${v}`)])} onChange={(going) => set({ going: going as typeof GOING[number] })} />
              <Choice label={t('q.arrive')} value={p.arrive} options={ARRIVE.map((v) => [v, dayAnswer(t, v)])} onChange={(arrive) => set({ arrive: arrive as typeof ARRIVE[number] })} />
              <Choice label={t('q.depart')} value={p.depart} options={['Wed', 'own'].map((v) => [v, dayAnswer(t, v)])} onChange={(depart) => set({ depart: depart as 'Wed' | 'own' })} />
              <Form.Group>
                <Form.Label className="fw-semibold">{t('q.activities')}</Form.Label>
                <div className="d-flex gap-3 flex-wrap">
                  {ACTIVITIES.map((a) => (
                    <Form.Check key={a} id={`act-${a}`} label={t(`activities.${a}`)} checked={p.activities.includes(a)}
                      onChange={() =>
                        // Toggle against the latest answers, not this render's copy, so quick clicks don't overwrite each other.
                        save.save((cur) => ({ activities: (cur.activities.includes(a) ? cur.activities.filter((x) => x !== a) : [...cur.activities, a]) as typeof ACTIVITIES[number][] }))
                      } />
                  ))}
                </div>
              </Form.Group>
              <Choice label={t('q.skipass')} value={p.skipassDays == null ? null : String(p.skipassDays)}
                options={[1, 2, 0].map((d) => [String(d), skipassAnswer(t, d)])}
                onChange={(d) => set({ skipassDays: Number(d) as typeof SKIPASS_DAYS[number] })} />
            </Stack>
          ) : STEPS[current] === 'travel' ? (
            <TravelStep p={p} trip={trip.data} save={set} people={people.data ?? {}} locked={locked} />
          ) : STEPS[current] === 'food' ? (
            <FoodStep p={p} save={save.save} people={people.data ?? {}} locked={locked} />
          ) : STEPS[current] === 'sleep' ? (
            <SleepStep p={p} trip={trip.data} save={set} people={people.data ?? {}} locked={locked} />
          ) : STEPS[current] === 'gear' ? (
            <GearStep p={p} trip={trip.data} save={set} people={people.data ?? {}} locked={locked} />
          ) : (
            <>
              <figure className="sg-seal">
                <SatorKnot size={280} />
                <figcaption>
                  {t('deco.satorWords')}<br />{t('deco.satorReads')}<br /><strong>{t('deco.satorCheck')}</strong>
                </figcaption>
              </figure>
              <ReviewStep p={p} trip={trip.data} people={people.data ?? {}} />
            </>
          )}
        </fieldset>
        {STEPS[current] === 'review' && p.submittedAt ? (
          // Submitted: the review ends with a single confirmation instead of Back / Submit / Start over.
          <div className="q-actions q-actions-review"><span className="btn btn-success pe-none" role="status">{t('q.submittedButton')}</span></div>
        ) : (
        <div className={`d-flex gap-2 q-actions${STEPS[current] === 'review' ? ' q-actions-review' : ''}`}>
          <Button variant="outline-secondary" disabled={current === 0} onClick={() => go(current - 1)}>{t('q.back')}</Button>
          {current < STEPS.length - 1
            ? <Button onClick={() => go(current + 1)}>{t('q.next')}</Button>
            : <Button variant="success" disabled={locked || submit.isPending} onClick={submitAndShow}>{t('q.submit')}</Button>}
          <span className="ms-auto align-self-center small" role="status">{save.isError ? <span className="text-danger">{errorText(t, save.error)}</span> : save.isSuccess && t('q.saved')}</span>
          <Button variant="link" className="text-danger" disabled={locked} onClick={() => { if (confirm(t('q.startOverConfirm'))) { setStep(0); startOver.mutate(); } }}>
            {t('q.startOver')}
          </Button>
        </div>
        )}
        {submit.error && <Alert variant="warning" className="mt-3">{errorText(t, submit.error)}</Alert>}
      </Card>
    </Stack>
  );
}

