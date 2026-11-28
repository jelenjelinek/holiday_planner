import type * as t from '../db/schema';
import { ACTIVITIES, isVanDriver } from '../../shared/constants';
import type { Participant } from '../../shared/types';

type ParticipantRow = typeof t.participants.$inferSelect;

export function toParticipant(r: ParticipantRow): Participant {
  // activity_other is no longer used, and an old "other" activity is dropped (it is no longer a choice).
  const { tripId: _t, skipass: _legacy, activityOther: _other, ...rest } = r;
  // A van driver needs a licence: an older answer saved without one does not count (isVanDriver).
  return { ...rest, activities: rest.activities.filter((a) => (ACTIVITIES as readonly string[]).includes(a)), vanDriver: isVanDriver(rest), skipassDays: rest.skipassDays as Participant['skipassDays'] };
}

export function emptyParticipant(email: string): Participant {
  return {
    email, nickname: null, going: null, arrive: null, depart: null, activities: [], skipassDays: null, homePlace: null,
    homeLon: null, homeLat: null, travelMode: null, carSeats: null, roofBox: false, licence: null, vanDriver: false,
    diet: [], allergy: '', drinks: [], ladiesRoom: null, snores: false, gearNote: '', step: 0, submittedAt: null,
    updatedAt: new Date(0).toISOString(),
  };
}
