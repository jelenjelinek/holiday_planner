// Response shapes of the JSON API (/holiday/api/*).
import type { ShiftRole } from './constants';

export type RegistrationState = 'scheduled' | 'open' | 'closed';

export interface Me {
  email: string;
  name: string;
  picture?: string;
  isManager: boolean;
  onInviteList: boolean;
  authMode: 'google' | 'access' | 'dev';
}

export interface Participant {
  email: string;
  nickname: string | null;
  going: 'yes' | 'maybe' | 'no' | null;
  arrive: string | null;
  depart: string | null;
  activities: string[];
  skipass: boolean | null;
  homePlace: string | null;
  homeLon: number | null;
  homeLat: number | null;
  travelMode: 'ride' | 'car' | null;
  carSeats: number | null;
  roofBox: boolean;
  licence: boolean | null;
  vanDriver: boolean;
  diet: string[];
  allergy: string;
  drinks: string[];
  ladiesRoom: boolean | null;
  snores: boolean;
  gearNote: string;
  step: number;
  submittedAt: string | null;
  updatedAt: string;
}

export interface Room { id: string; name: string; building: string; floor: string; beds: number; extraBeds: number; ladiesOnly: boolean }
export interface Meal {
  id: string; day: string; slot: string; time: string; cleanTime: string; dish: string;
  needCook: number; needClean: number; baseServings: number; vegetarianOption: boolean; veganOption: boolean;
}
export interface Vehicle { id: string; kind: 'van' | 'car'; name: string; seats: number; ownerEmail: string | null; fromPlace: string; departTo: string; departBack: string }
export interface GearItem { id: string; name: string; source: 'brno' | 'swiss'; carrierEmail: string | null }
export interface Place { name: string; lon: number; lat: number }

export interface Trip {
  id: string;
  name: string;
  place: string;
  startDate: string;
  days: string[];
  registrationOpens: string;
  registrationCloses: string;
  registrationOverride: 'open' | 'closed' | null;
  registration: RegistrationState;
  rooms: Room[];
  meals: Meal[];
  vehicles: Vehicle[];
  gear: GearItem[];
  places: Record<string, Place>;
}

export interface Shift { mealId: string; email: string; role: ShiftRole }

export interface ShoppingRow { shop: string; item: string; unit: string; qty: number; mealIds: string[] }

export interface Overview {
  invited: number;
  registered: number;
  inProgress: number;
  notStarted: number;
  going: number;
  missingShifts: number;
  withoutBed: number;
  withoutSeat: number;
}

export interface KitchenSlot extends Meal { chef: string[]; cooks: string[]; cleaners: string[] }
export interface Kitchen { slots: KitchenSlot[]; missing: { email: string; needs: ('cook' | 'clean')[] }[] }

/** Display names for everyone on the invite list or registered: email -> name (nickname if set). */
export type People = Record<string, string>;

export interface BedTaken { roomId: string; bedIndex: number; email: string }

export interface EmployeeRow { email: string; firstName: string; lastName: string; active: boolean; registered: boolean }
