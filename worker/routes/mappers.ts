import type * as t from '../db/schema';
import type { Participant } from '../../shared/types';

type ParticipantRow = typeof t.participants.$inferSelect;

export function toParticipant(r: ParticipantRow): Participant {
  const { tripId: _t, skipass: _legacy, ...rest } = r;
  return { ...rest, skipassDays: rest.skipassDays as Participant['skipassDays'] };
}

export function emptyParticipant(email: string): Participant {
  return {
    email, nickname: null, going: null, arrive: null, depart: null, activities: [], activityOther: null, skipassDays: null, homePlace: null,
    homeLon: null, homeLat: null, travelMode: null, carSeats: null, roofBox: false, licence: null, vanDriver: false,
    diet: [], allergy: '', drinks: [], ladiesRoom: null, snores: false, gearNote: '', step: 0, submittedAt: null,
    updatedAt: new Date(0).toISOString(),
  };
}
