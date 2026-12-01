import type { TFunction } from 'i18next';
import { Fragment, type ReactNode } from 'react';
import { Alert } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { gearName } from '../../lib/seedText';
import { Link } from 'react-router';
import { byMealOrder, withoutRestrictions } from '../../../shared/constants';
import { mealsMissingRecipe } from '../../../shared/schema';
import type { Participant, People, Trip } from '../../../shared/types';
import { useBeds, useMyId, useMyRideMates, useMyRoommates, useMyShifts } from '../../api/hooks';
import { dayAnswer, skipassAnswer } from './fields';
import { activitiesText } from '../../lib/activities';
import { NAME_COLLATION } from '../../lib/names';

/** Questions still unanswered, as i18n keys of the question text (empty = ready to submit). */
export function missingAnswers(p: Participant, opts: { hasCook: boolean; hasClean: boolean; hasBed: boolean }): string[] {
  if (!p.going) return ['q.going'];
  if (p.going !== 'yes') return [];
  const miss: string[] = [];
  if (!p.arrive) miss.push('q.arrive');
  if (!p.depart) miss.push('q.depart');
  if (!p.homePlace) miss.push('q.home');
  if (!p.travelMode) miss.push('q.travelMode');
  if (p.licence == null && p.travelMode !== 'car') miss.push('q.licence'); // own-car drivers have one
  if (!opts.hasCook || !opts.hasClean) miss.push('q.shifts');
  if (!opts.hasBed) miss.push('q.bed');
  return miss;
}

export function ReviewStep({ p, trip, people }: { p: Participant; trip: Trip; people: People }) {
  const { t } = useTranslation();
  const shifts = useMyShifts();
  const myId = useMyId();
  const beds = useBeds();
  const mates = useMyRoommates();
  const rideMates = useMyRideMates();
  const my = shifts.data ?? [];
  const bed = beds.data?.find((b) => !!myId && b.person === myId);
  const room = bed && trip.rooms.find((r) => r.id === bed.roomId);
  const miss = missingAnswers(p, { hasCook: my.some((s) => s.role !== 'clean'), hasClean: my.some((s) => s.role === 'clean'), hasBed: !!bed });
  const meal = (id: string) => trip.meals.find((m) => m.id === id);
  const sortNames = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b, NAME_COLLATION));
  const mateNames = sortNames((mates.data?.people ?? []).map((e) => people[e] ?? e));
  // Meals I cook as chef that still need my recipe (required to submit).
  const noRecipe = p.going === 'yes' ? mealsMissingRecipe(my, trip.meals).sort(byMealOrder) : [];
  const yesNo = (v: boolean | null) => (v == null ? '—' : v ? t('q.yes') : t('q.no'));
  const rows: [ReactNode, ReactNode][] = [
    [t('q.going'), p.going ? t(`q.${p.going}`) : '—'],
    ...(p.going === 'yes' ? ([
      [t('q.arrive'), dayAnswer(t, p.arrive)],
      [t('q.depart'), dayAnswer(t, p.depart)],
      [t('q.activities'), activitiesText(t, p)],
      [t('q.skipass'), skipassAnswer(t, p.skipassDays)],
      [t('q.home'), p.homePlace || '—'],
      [t('q.travelMode'), p.travelMode === 'car' ? t('q.modeCarWith', { count: (p.carSeats ?? 4) - 1 }) : p.travelMode === 'ride' ? t('q.modeRide') : '—'],
      [t('q.licence'), yesNo(p.travelMode === 'car' ? true : p.licence) + (p.vanDriver ? ` · ${t('q.vanDriver')}` : '')],
      [t('q.rideMatesShort'), sortNames((rideMates.data?.people ?? []).map((e) => people[e] ?? e)).join(', ') || '—'],
      [t('q.diet'), [withoutRestrictions(p.diet) ? t('q.dietNone') : p.diet.filter((d) => d !== 'none').map((d) => t(`diets.${d}`)).join(', '), p.allergy].filter(Boolean).join(', ')],
      [t('q.drinks'), p.drinks.map((d) => t(`drinks.${d}`)).join(', ') || '—'],
      // One shift per line, in meal order.
      [t('q.shifts'), my.length ? [...my].sort((a, b) => { const ma = meal(a.mealId), mb = meal(b.mealId); return ma && mb ? byMealOrder(ma, mb) : 0; })
        .map((s) => { const m = meal(s.mealId); return m ? <div key={s.mealId}>{`${t(`days.${m.day}`)} ${t(`slots.${m.slot}`, { defaultValue: m.slot })} · ${t(`q.${s.role}`)}`}</div> : null; }) : '—'],
      // One line for the stay: the room, then the colleagues I would like to share it with (alphabetical).
      [t('q.reviewStay'), [room ? room.name : t('q.reviewNoBed'),
        mateNames.length ? t('q.reviewSharedWith', { names: mateNames.join(', ') }) : ''].filter(Boolean).join(', ')],
      [t('q.gearCarry'), trip.gear.filter((g) => !!myId && g.carrier === myId).map((g) => gearName(t, g)).join(', ') || '—'],
      [<>{t('q.gearNote')} <span className="fw-normal">{t('q.gearNoteHint')}</span></>, p.gearNote || '—'],
    ] as [string, ReactNode][]) : []),
  ];
  return (
    <>
      {miss.length
        ? <Alert variant="warning"><div className="fw-semibold">{t('q.reviewMissing')}</div><ul className="mb-0">{miss.map((k) => <li key={k}>{t(k)}</li>)}</ul></Alert>
        : !noRecipe.length && !p.submittedAt && <Alert variant="success">{t('q.reviewAllDone')}</Alert>}
      {noRecipe.length > 0 && (
        <Alert variant="warning">
          {t('q.recipeMissingReview', { meals: mealNames(t, noRecipe) })}{' '}
          <Link to={`/questionnaire?step=food#recipe-${noRecipe[0]!.id}`}>{t('q.recipeAddLink', { food: t('q.steps.food') })}</Link>
        </Alert>
      )}
      <dl className="row mb-0 review-list">
        {rows.map(([k, v], i) => <Fragment key={i}><dt className="col-5">{k}</dt><dd className="col-7">{v}</dd></Fragment>)}
      </dl>
    </>
  );
}

/** "Monday · Dinner, Tuesday · Dinner" for a list of meals. */
export const mealNames = (t: TFunction, meals: { day: string; slot: string }[]) =>
  meals.map((m) => `${t(`days.${m.day}`)} · ${t(`slots.${m.slot}`, { defaultValue: m.slot })}`).join(', ');
