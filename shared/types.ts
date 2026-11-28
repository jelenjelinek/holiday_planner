// Response shapes of the JSON API (API_BASE_PATH in constants.ts, /api/*).
import type { ShiftRole, VehicleKind } from './constants';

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
  going: 'yes' | 'no' | 'maybe' | null; // "maybe" only on older registrations
  arrive: string | null;
  depart: string | null;
  activities: string[];
  skipassDays: 0 | 1 | 2 | null; // ski pass from MapTiler, days (0 = none)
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
  /** The chef's menu (blank until written). A chef's change waits for a manager to sync the ingredients. */
  menu?: string; menuChangedBy?: string | null; menuChangedAt?: string | null; menuSyncedAt?: string | null;
  /** The chef's recipe: a link, or typed text with the number of servings it makes (see recipeSchema). */
  recipeUrl?: string | null; recipeText?: string | null; recipeServings?: number | null;
}

/** A chef's menu change the managers still have to sync (ingredients are not regenerated automatically). */
export interface MenuChange { mealId: string; day: string; slot: string; menu: string; changedBy: string; changedAt: string }
export interface Vehicle { id: string; kind: VehicleKind; name: string; seats: number; ownerEmail: string | null; fromPlace: string; departTo: string; departBack: string }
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

/** One line of a chef's menu shopping table (empty lines have item '' and qty null). */
export interface ShoppingLine { line: number; item: string; qty: number | null; unit: string; shop: string }
/** A chef's menu with its shopping lines: SHOPPING_LINES, or up to the last saved line if that is further down. */
export interface ShoppingMenu { mealId: string; day: string; slot: string; menu: string; chef: string | null; lines: ShoppingLine[] }
/** A shopping line without its place in the table (a suggestion from Claude). */
export type ShoppingDraft = Omit<ShoppingLine, 'line'>;
/** Claude's suggested ingredients for one menu (not saved). */
export interface ShoppingSuggestion { lines: ShoppingDraft[] }

export interface ShoppingRow { shop: string; item: string; unit: string; qty: number; mealIds: string[] }

export interface Overview {
  invited: number;
  registered: number;
  inProgress: number;
  notGoing: number;
  notStarted: number;
  going: number;
  missingShifts: number;
  withoutBed: number;
  withoutSeat: number;
  menuChanges: MenuChange[];
}

export interface KitchenSlot extends Meal { chef: string[]; cooks: string[]; cleaners: string[] }
export interface Kitchen { slots: KitchenSlot[]; missing: { email: string; needs: ('cook' | 'clean')[] }[] }

/** Display names for everyone on the invite list or registered: email -> name (nickname if set). */
export type People = Record<string, string>;

/** My seat in one direction: the vehicle, when it leaves, who drives and who else rides (names). */
export interface RideLeg { vehicleId: string; name: string; kind: VehicleKind; departs: string; isDriver: boolean; driver: string | null; others: string[] }
export interface MyRide { to: RideLeg | null; back: RideLeg | null }

export interface BedTaken { roomId: string; bedIndex: number; email: string }
/** A free bed held for a wished roommate (forEmail) in the room of the person who wished for them (byEmail). */
export interface BedHold { roomId: string; bedIndex: number; forEmail: string; byEmail: string }

/** Where someone is in registering (managers' Attendees page). */
export type AttendeeStatus = 'registered' | 'inProgress' | 'notGoing';
/** One person registering, as the managers see them: answers in short plus kitchen shifts and bed. */
export interface AttendeeRow {
  email: string; firstName: string; lastName: string; nickname: string | null; invited: boolean;
  status: AttendeeStatus; submittedAt: string | null; arrive: string | null; depart: string | null; homePlace: string | null;
  travelMode: 'ride' | 'car' | null; carSeats: number | null; vanDriver: boolean;
  /** chef: chef of at least one meal; cook: any cooking shift (chef or helper); clean: a cleaning shift. */
  chef: boolean; cook: boolean; clean: boolean; room: string | null; diet: string[]; allergy: string;
  going: 'yes' | 'no' | 'maybe' | null; activities: string[]; skipassDays: 0 | 1 | 2 | null;
}

/** "Update my Excel" for the managers: whether it is set up, the sheet, and how the last runs went (ISO times). */
export interface ExcelStatus { enabled: boolean; sheetUrl: string | null; lastWrittenAt: string | null; lastCheckedAt: string | null; lastError: string | null }
/** Result of pressing "Update my Excel": written, or nothing had changed since the last write. */
export interface ExcelSyncResult extends ExcelStatus { outcome: 'written' | 'unchanged' }

export interface EmployeeRow { email: string; firstName: string; lastName: string; active: boolean; status: AttendeeStatus | 'notStarted' }

/** How many people going start in each pickup group (no names: attendees see counts only). */
export interface StartGroupCount { key: string; name: string; count: number }
/** People going per travel group (the route stop where they join), with the towns they start from. */
export interface TravelGroupCount { key: string; name: string; count: number; towns: { name: string; count: number }[] }

/** One person going, as the transport planner needs them. */
/** rideTo: the seat on the seating plan for the way to Scuol (vehicle and whether driving), or none yet. */
export interface TransportPerson {
  email: string; name: string; homePlace: string | null; travelMode: 'ride' | 'car' | null;
  carSeats: number | null; roofBox: boolean; licence: boolean | null; vanDriver: boolean;
  rideTo: { kind: VehicleKind; name: string; driver: boolean } | null;
}
export interface TransportGroup { key: string; name: string; lon: number | null; lat: number | null; members: TransportPerson[] }
export interface Transport { groups: TransportGroup[]; noStart: TransportPerson[] }

/** A person on the seating plan: who they are, their travel group and whether they may drive a van. */
/** A departure area of the parking lot: a travel group (the route stop where people join the convoy). */
export interface SeatArea { key: string; name: string }
/** rideWith: names of the colleagues this person would like to travel with (from the questionnaire). */
export interface SeatPerson { email: string; name: string; area: SeatArea | null; travelMode: 'ride' | 'car' | null; licence: boolean | null; vanDriver: boolean; rideWith: string[] }
/** A vehicle on the seating plan: slots[0] is the driver's seat, then front to back; extra = people beyond its size. */
export interface SeatingVehicle {
  id: string; kind: VehicleKind; name: string; seats: number; ownerEmail: string | null; fromPlace: string; depart: string;
  /** Where it is parked: a van's departure town, an own car's owner's travel group. */
  area: SeatArea | null;
  slots: (SeatPerson | null)[]; extra: SeatPerson[];
}
/** The seating plan for one direction: vehicles with who sits in them, people still without a seat, and how many travel on their own. */
export interface Seating { direction: 'to' | 'back'; vehicles: SeatingVehicle[]; waiting: SeatPerson[]; onOwn: number; areas: SeatArea[] }
