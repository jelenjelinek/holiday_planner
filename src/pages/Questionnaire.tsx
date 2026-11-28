import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Modal, Stack } from 'react-bootstrap';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { OutroScene } from '../components/sgraffito/Outro';
import { afterSubmit } from '../lib/doors';

/** How long the outro stays before the house: long enough to take in the lit house (the owner found 3.6 s too quick). */
const OUTRO_MS = 7000;
import { ACTIVITIES, ARRIVE, byMealTime, GOING, KITCHEN_STEP, QUESTIONNAIRE_STEPS as STEPS, SKIPASS_DAYS } from '../../shared/constants';
import { hasRequiredShifts, mealsMissingRecipe, type ParticipantPatch } from '../../shared/schema';
import { useMe, useMyParticipant, useMyShifts, usePeople, useSaveParticipant, useStartOver, useSubmit, useTrip } from '../api/hooks';
import { BlurText, Choice, dayAnswer, LeadChoice, skipassAnswer } from './questionnaire/fields';
import { FoodStep } from './questionnaire/FoodStep';
import { GearStep } from './questionnaire/GearStep';
import { mealNames, ReviewStep } from './questionnaire/ReviewStep';
import { SleepStep } from './questionnaire/SleepStep';
import { TravelStep } from './questionnaire/TravelStep';
import { FlowerVase, SatorKnot } from '../components/sgraffito/Baroque';
import { errorText } from '../lib/errors';
import { DateLine, Hexafoil, Plaque, SunRosette } from '../components/sgraffito/Ornaments';

export function Questionnaire() {
  const { t, i18n } = useTranslation();
  const user = useMe();
  const trip = useTrip();
  const me = useMyParticipant();
  const people = usePeople();
  const shifts = useMyShifts();
  const save = useSaveParticipant();
  const submit = useSubmit();
  const [justSubmitted, setJustSubmitted] = useState(false);
  const navigate = useNavigate();
  // Coming: the outro scene plays, then the house (the crossroads), where the main door now leads to My trip (a click
  // or Escape skips to the house). Not coming: glide up to the
  // "Thank you" banner that appears at the top (instantly if motion is reduced).
  const [outro, setOutro] = useState(false);
  const submitAndShow = () => submit.mutate(undefined, {
    onSuccess: (p) => {
      if (afterSubmit(p) === 'outro') return setOutro(true);
      setJustSubmitted(true);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })));
    },
  });
  const startOver = useStartOver();
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  // Switching from Yes to No gives up shifts, bed, seats, gear and a chef's recipe on the server: ask first.
  const [confirmNo, setConfirmNo] = useState(false);
  // Bumped on start over: remounts the step so no typed-in text survives from before.
  const [fresh, setFresh] = useState(0);
  const doStartOver = () => startOver.mutate(undefined, {
    onSuccess: () => {
      setConfirmStartOver(false);
      setJustSubmitted(false);
      setStep(0);
      setFresh((n) => n + 1);
      window.scrollTo({ top: 0 });
    },
  });
  // ?step=travel (or another step name) opens that step, e.g. from the "Change" links on My trip.
  const [params] = useSearchParams();
  const urlStep = STEPS.indexOf(params.get('step') as (typeof STEPS)[number]);
  const [step, setStep] = useState<number | null>(urlStep >= 0 ? urlStep : null);
  // Follow ?step= on every navigation, also a repeated click on the same link (the location key changes each time).
  const location = useLocation();
  useEffect(() => {
    if (urlStep >= 0) { setStep(urlStep); if (!location.hash) window.scrollTo({ top: 0 }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per navigation, not per render
  }, [location.key]);
  if (!me.data || !trip.data) return null;
  const p = me.data;
  if (p.going === 'yes' && !shifts.data) return null;
  // Not coming: the questionnaire ends after "Are you coming?". Nothing else is asked, and the answer is sent from step 1.
  const notComing = p.going === 'no';
  const steps = notComing ? STEPS.slice(0, 1) : STEPS;
  // Attendees can edit only while registration is open; managers always (the API enforces the same rule).
  const locked = trip.data.registration !== 'open' && !user.data?.isManager;
  // People going cannot get past the kitchen step without a cooking and a cleaning shift (the API enforces it too).
  // While locked nothing can be picked, so every step stays open for reading.
  const kitchenBlocked = !locked && p.going === 'yes' && !hasRequiredShifts(shifts.data ?? []);
  const lastStep = kitchenBlocked ? KITCHEN_STEP : steps.length - 1;
  // A chef submits only with a recipe for each meal they cook as chef (the API enforces it too).
  const noRecipe = p.going === 'yes' ? mealsMissingRecipe(shifts.data ?? [], trip.data.meals).sort(byMealTime) : [];
  const current = notComing ? 0 : Math.min(step ?? p.step, lastStep, steps.length - 1);
  const set = (patch: ParticipantPatch) => save.save(patch);
  // Moving between steps is remembered on the server only when the person can edit (no failing saves when locked).
  const go = (i: number) => { if (i > lastStep) return; setStep(i); if (!locked) save.save({ step: i }); };
  const progress = ((current + (p.submittedAt ? 1 : 0)) / steps.length) * 100;

  return (
    <Stack gap={3}>
      {outro && (
        <OutroScene title={t('outro.title')} sub={t('outro.sub')} mainSign={t('crossroads.attendees')} sideSign={t('crossroads.organisers')}
          duration={OUTRO_MS} onDone={() => { setOutro(false); navigate('/'); }} />
      )}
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
          {steps.map((s, i) => {
            const done = i < current || !!p.submittedAt;
            return (
              <li key={s} className={done ? 'done' : undefined}>
                <button type="button" className={i === current ? 'current' : done ? 'done' : undefined} aria-current={i === current ? 'step' : undefined}
                  disabled={i > lastStep} title={i > lastStep ? t('q.shiftsNeeded') : undefined} onClick={() => go(i)}>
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
          {notComing ? (
            <>
              <Plaque sub={t('deco.notComingSub')}>{t('deco.notComing')}</Plaque>
              <p className="sg-registered-text mb-0">{t(locked ? 'q.submittedNoLocked' : 'q.submittedNo')}</p>
            </>
          ) : (
            <>
              <Plaque sub={t('deco.registeredSub')}>{t('deco.registered')}</Plaque>
              <p className="sg-registered-text mb-0"><Trans i18nKey={locked ? 'q.submittedLocked' : 'q.submitted'} components={{ trip: <Link to="/my-trip" /> }} /></p>
            </>
          )}
          <DateLine text={`AD${new Date(p.submittedAt).getFullYear()}`} />
        </div>
      )}

      <Card body>
        <h2 className="h4">{t(`q.steps.${STEPS[current]}`)}</h2>
        <fieldset disabled={locked} key={fresh}>
          {STEPS[current] === 'attend' ? (
            <Stack gap={3}>
              <LeadChoice label={t('q.going')} hint={t('q.goingHint')} value={p.going} options={GOING.map((v) => [v, t(`q.${v}`)])} onChange={(going) => (going === 'no' && p.going === 'yes' ? setConfirmNo(true) : set({ going: going as typeof GOING[number] }))} />
              {/* The app calls everyone by the nickname from the employee list; only people it gives none may pick one. */}
              {user.data && !user.data.listNickname && (
                <BlurText id="nickname" label={t('q.nickname')} placeholder={user.data.name} value={p.nickname ?? ''}
                  onSave={(nickname) => set({ nickname: nickname || null })} />
              )}
              {!notComing && <>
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
              </>}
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
        {current === steps.length - 1 && p.submittedAt ? (
          // Submitted: the last step ends with a single confirmation instead of Back / Submit / Erase my answers.
          <div className="q-actions q-actions-review"><span className="btn btn-success pe-none" role="status">{t(notComing ? 'q.submittedNoButton' : 'q.submittedButton')}</span></div>
        ) : (
        <div className={`d-flex gap-2 q-actions${STEPS[current] === 'review' ? ' q-actions-review' : ''}`}>
          <Button variant="outline-secondary" disabled={current === 0} onClick={() => go(current - 1)}>{t('q.back')}</Button>
          {current < steps.length - 1
            ? <Button disabled={current + 1 > lastStep} aria-describedby={current + 1 > lastStep ? 'q-next-blocked' : undefined} onClick={() => go(current + 1)}>{t('q.next')}</Button>
            : <>
              <Button variant="success" disabled={locked || submit.isPending || noRecipe.length > 0} aria-describedby={noRecipe.length ? 'q-submit-blocked' : undefined}
                onClick={submitAndShow}>{t(notComing ? 'q.submitNo' : 'q.submit')}</Button>
              {noRecipe.length > 0 && !locked && <span id="q-submit-blocked" className="align-self-center small fw-semibold">{t('q.recipeNeeded', { meals: mealNames(t, noRecipe) })}</span>}
            </>}
          {current + 1 > lastStep && current < steps.length - 1 && <span id="q-next-blocked" className="align-self-center small fw-semibold">{t('q.shiftsNeeded')}</span>}
          {/* Right side: the save status as a word, centred on the Erase my answers button beside it. */}
          <div className="ms-auto d-flex align-items-center gap-3" role="status" aria-live="polite">
            {save.isError
              ? <span className="small text-danger">{errorText(t, save.error)}</span>
              : save.isSuccess && <span className="small">{t('q.saved')}</span>}
            <Button variant="outline-danger" disabled={locked} onClick={() => setConfirmStartOver(true)}>{t('q.startOver')}</Button>
          </div>
        </div>
        )}
        {submit.error && <Alert variant="warning" className="mt-3">{errorText(t, submit.error)}</Alert>}
      </Card>
      <Modal show={confirmNo} onHide={() => setConfirmNo(false)} centered>
        <Modal.Header closeButton><Modal.Title as="h2" className="h5">{t('q.noTitle')}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="mb-2">{t(p.submittedAt ? 'q.noBodySubmitted' : 'q.noBody')}</p>
          <ul className="mb-2">
            {(['noShifts', 'noBed', 'noSeats', 'noGear'] as const).map((k) => <li key={k}>{t(`q.${k}`)}</li>)}
          </ul>
          <p className="mb-0">{t('q.noNote')}</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setConfirmNo(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" onClick={() => { setConfirmNo(false); set({ going: 'no' }); }}>{t('q.noYes')}</Button>
        </Modal.Footer>
      </Modal>
      <Modal show={confirmStartOver} onHide={() => setConfirmStartOver(false)} centered>
        <Modal.Header closeButton><Modal.Title as="h2" className="h5">{t('q.startOverConfirm')}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="mb-0">{t('q.startOverBody')}</p>
          {startOver.error && <Alert variant="warning" className="mt-3 mb-0">{errorText(t, startOver.error)}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setConfirmStartOver(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" disabled={startOver.isPending} onClick={doStartOver}>{t('q.startOverYes')}</Button>
        </Modal.Footer>
      </Modal>
    </Stack>
  );
}

