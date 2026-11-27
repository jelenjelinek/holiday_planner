import { Fragment } from 'react';
import { Alert, Badge, Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { isEverybodyMeal, withoutRestrictions, type ShiftRole } from '../../../shared/constants';
import type { KitchenSlot, Participant, People, Trip } from '../../../shared/types';
import { useKitchenCrews, useMe, useMyShifts } from '../../api/hooks';

/** One kitchen duty: my shift at a meal, or the clean-up everybody does together. */
interface Duty { slot: KitchenSlot; role: ShiftRole | 'everybody' }

/** Food & kitchen: what I eat and drink, and my kitchen shifts with their time, menu and crew. */
export function FoodCard({ p, trip, people }: { p: Participant; trip: Trip; people: People }) {
  const { t } = useTranslation();
  const crews = useKitchenCrews();
  const mine = useMyShifts();
  const me = useMe();
  // Same rule as the questionnaire and the API: attendees change shifts and menus only while registration is open.
  const locked = trip.registration !== 'open' && !me.data?.isManager;
  const going = p.going === 'yes';
  const nameOf = (e: string) => people[e] ?? e.split('@')[0]!;

  const diet = withoutRestrictions(p.diet) ? t('q.dietNone') : p.diet.map((d) => t(`diets.${d}`)).join(', ');
  const food: [string, string][] = [
    [t('trip.diet'), diet],
    ...(p.allergy ? [[t('trip.allergy'), p.allergy] as [string, string]] : []),
    [t('trip.drinks'), p.drinks.map((d) => t(`drinks.${d}`)).join(', ') || '—'],
  ];

  // Duties in meal order (the kitchen list is sorted by day and time); the shared clean-up comes in its place.
  const slots = crews.data?.slots ?? [];
  const roleAt = new Map((mine.data ?? []).map((s) => [s.mealId, s.role]));
  // Only people who come have duties (shifts are freed on the server when someone stops going).
  const duties: Duty[] = !going ? [] : slots.flatMap((slot): Duty[] => {
    if (isEverybodyMeal(slot)) return [{ slot, role: 'everybody' }];
    const role = roleAt.get(slot.id);
    return role ? [{ slot, role }] : [];
  });
  const cooking = duties.some((d) => d.role === 'chef' || d.role === 'cook');
  const cleaning = duties.some((d) => d.role === 'clean');
  const loaded = !!crews.data && !!mine.data;

  return (
    <Card body className="h-100">
      <h2 className="h5">{t('trip.food')}</h2>
      <div className="trip-food">
        <div>
          <h3 className="h6">{t('trip.myFood')}</h3>
          <dl className="row mb-2">
            {food.map(([k, v]) => <Fragment key={k}><dt className="col-5">{k}</dt><dd className="col-7">{v}</dd></Fragment>)}
          </dl>
        </div>
        <div>
          <h3 className="h6">{t('trip.duties')}</h3>
          {!going && <p className="small mb-0">{t('trip.dutiesNotGoing')}</p>}
          {going && loaded && (!cooking || !cleaning) && (
            <Alert variant="warning" className="py-2 small">
              {t(!cooking && !cleaning ? 'trip.dutiesNone' : !cooking ? 'trip.dutiesNoCook' : 'trip.dutiesNoClean')}{' '}
              {locked ? t('trip.dutiesAskOrganisers') : <Link to="/questionnaire?step=food">{t('trip.dutiesPick')}</Link>}
            </Alert>
          )}
          {loaded && duties.length > 0 && (
            <ul className="trip-duties list-unstyled mb-0">
              {duties.map(({ slot, role }) => <DutyRow key={slot.id} slot={slot} role={role} me={p.email} locked={locked} nameOf={nameOf} />)}
            </ul>
          )}
        </div>
      </div>
      {!locked && <Link to="/questionnaire?step=food" className="small">{t('trip.change')}</Link>}
    </Card>
  );
}

const ROLE_LABEL = { chef: 'trip.roleChef', cook: 'trip.roleCook', clean: 'trip.roleClean', everybody: 'trip.roleEverybody' } as const;

function DutyRow({ slot, role, me, locked, nameOf }: Duty & { me: string; locked: boolean; nameOf: (e: string) => string }) {
  const { t } = useTranslation();
  const everybody = role === 'everybody';
  const cleaningUp = role === 'clean';
  // Cooks work before the meal, cleaners after it.
  const time = cleaningUp ? slot.cleanTime : slot.time;
  // The rest of my crew: the chef and helpers when cooking, the other cleaners when cleaning up.
  const crew = (cleaningUp ? slot.cleaners : [...slot.chef, ...slot.cooks]).filter((e) => e !== me);
  const menu = everybody ? slot.dish : slot.menu?.trim();
  return (
    <li className={`trip-duty${everybody ? ' trip-duty-all' : ''}`}>
      <div className="d-flex flex-wrap align-items-baseline column-gap-2">
        {cleaningUp
          ? <Badge bg="light" text="dark" className="border">{t(ROLE_LABEL[role])}</Badge>
          : <Badge bg={everybody ? 'secondary' : 'primary'}>{t(ROLE_LABEL[role])}</Badge>}
        <span className="fw-semibold">{t(`days.${slot.day}`)}{time && <> · {time}</>}</span>
        <span>{t(`slots.${slot.slot}`, { defaultValue: slot.slot })}</span>
      </div>
      {!cleaningUp && (
        <div className="small">
          {menu ? menu : role === 'chef' && !locked ? t('trip.menuYours') : t('trip.menuNotYet')}
        </div>
      )}
      {!everybody && (
        <div className="small text-body-secondary">
          {crew.length ? t('trip.with', { names: crew.map(nameOf).join(', ') }) : t('trip.crewNotYet')}
        </div>
      )}
    </li>
  );
}
