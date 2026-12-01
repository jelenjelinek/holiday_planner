// The managers' workbook for "Update my Excel": six tabs of plain values (Attendees, Rooms, Transport, Kitchen,
// Shopping, Gear), built from the database. No spreadsheet library: the Google Sheets API takes rows of values, and
// building arrays stays well within the Workers CPU limits.
import { eq } from 'drizzle-orm';
import { byMealOrder, isEverybodyMeal } from '../../shared/constants';
import { recipeOf, recipeTitle } from '../../shared/schema';
import type { SeatPerson } from '../../shared/types';
import * as t from '../db/schema';
import type { Db } from '../env';
import { toParticipant } from '../routes/mappers';
import { buildAttendees } from './attendees';
import { buildKitchen, mealOf } from './kitchen';
import { displayNames } from './people';
import { buildSeating, DIRECTIONS, vehicleArea } from './seating';
import { tripPlaces } from './trip';
import { eatersOf, shoppingTextOf } from './shopping';

export type Cell = string | number;
export interface Tab { title: string; rows: Cell[][] }

/** Tab names, in order. The sheet gets exactly these tabs (missing ones are added). */
export const TAB_TITLES = ['Attendees', 'Rooms', 'Transport', 'Kitchen', 'Shopping', 'Gear'] as const;

type Row<T extends keyof typeof t> = (typeof t)[T] extends { $inferSelect: infer R } ? R : never;

/** Everything the workbook shows, for one trip. */
export interface WorkbookData {
  participants: Row<'participants'>[];
  employees: Row<'employees'>[];
  shifts: Row<'shifts'>[];
  beds: Row<'bedAssignments'>[];
  rooms: Row<'rooms'>[];
  meals: Row<'meals'>[];
  vehicles: Row<'vehicles'>[];
  seats: Row<'seats'>[];
  gear: Row<'gearItems'>[];
  shoppingLines: Row<'shoppingLines'>[];
}

export async function loadWorkbookData(db: Db, tripId: string): Promise<WorkbookData> {
  const [participants, employees, shifts, beds, rooms, meals, vehicles, seats, gear, shoppingLines] = await Promise.all([
    db.select().from(t.participants).where(eq(t.participants.tripId, tripId)),
    db.select().from(t.employees),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, tripId)),
    db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, tripId)),
    db.select().from(t.rooms).where(eq(t.rooms.tripId, tripId)),
    db.select().from(t.meals).where(eq(t.meals.tripId, tripId)),
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, tripId)),
    db.select().from(t.seats).where(eq(t.seats.tripId, tripId)),
    db.select().from(t.gearItems).where(eq(t.gearItems.tripId, tripId)),
    db.select().from(t.shoppingLines).where(eq(t.shoppingLines.tripId, tripId)),
  ]);
  return { participants, employees, shifts, beds, rooms, meals, vehicles, seats, gear, shoppingLines };
}

const yesNo = (v: boolean | null | undefined) => (v == null ? '' : v ? 'yes' : 'no');
const list = (v: string[]) => v.join(', ');
const STATUS = { registered: 'registered', inProgress: 'in progress', notGoing: 'not going' } as const;

/** The six tabs, each a header row and then one row per person, bed, seat, meal, shopping line or gear item. */
export function buildWorkbook(d: WorkbookData): Tab[] {
  const emp = new Map(d.employees.map((e) => [e.email, e]));
  // The managers' private sheet: people by their full name from the employee list, else the name the app shows.
  const display = displayNames(d.employees, d.participants);
  const nickOf = (email: string) => display.get(email) ?? (email.includes('@') ? email.split('@')[0]! : email);
  const nameOf = (email: string) => {
    const e = emp.get(email);
    return (e && `${e.firstName} ${e.lastName}`.trim()) || nickOf(email);
  };
  const names = (emails: string[]) => list(emails.map(nameOf));
  const meal = (m: { day: string; slot: string }) => `${m.day} · ${m.slot}`;
  const meals = [...d.meals].sort(byMealOrder);

  const attendees = buildAttendees(d.participants.map(toParticipant), d.employees, d.shifts, d.beds, d.rooms);
  const shiftsOf = (email: string) => d.shifts.filter((s) => s.email === email)
    .map((s) => ({ s, m: d.meals.find((m) => m.id === s.mealId) }))
    .filter((x) => x.m).sort((a, b) => byMealOrder(a.m!, b.m!)).map(({ s, m }) => `${meal(m!)} (${s.role})`);
  const byEmail = new Map(d.participants.map((p) => [p.email, p]));
  const Attendees: Cell[][] = [
    ['Name', 'Nickname', 'Email', 'Status', 'Arrives', 'Leaves', 'Activities', 'Ski pass days', 'Starts from', 'Travel', 'Car seats',
      'Roof box', 'Driving licence', 'Van driver', 'Diet', 'Allergy / notes', 'Drinks', 'Room', 'Kitchen shifts', 'Snores', 'Gear note'],
    ...attendees.map((a) => {
      const p = byEmail.get(a.email)!;
      return [nameOf(a.email), nickOf(a.email), a.email, STATUS[a.status], a.arrive ?? '', a.depart ?? '', list(a.activities), a.skipassDays ?? '', a.homePlace ?? '',
        a.travelMode === 'car' ? 'own car' : a.travelMode === 'ride' ? 'needs a ride' : '', a.carSeats ?? '', a.travelMode === 'car' ? yesNo(p.roofBox) : '',
        yesNo(p.licence), yesNo(a.vanDriver), list(a.diet), a.allergy, list(p.drinks), a.room ?? '', list(shiftsOf(a.email)), yesNo(p.snores), p.gearNote];
    }),
  ];

  const Rooms: Cell[][] = [['Building', 'Floor', 'Room', 'Bed', 'Extra bed', 'Ladies only', 'Name', 'Email']];
  for (const r of [...d.rooms].sort((a, b) => a.building.localeCompare(b.building) || a.floor.localeCompare(b.floor) || a.name.localeCompare(b.name))) {
    for (let i = 0; i < r.beds + r.extraBeds; i++) {
      const who = d.beds.find((b) => b.roomId === r.id && b.bedIndex === i)?.email;
      Rooms.push([r.building, r.floor, r.name, i + 1, yesNo(i >= r.beds), yesNo(r.ladiesOnly), who ? nameOf(who) : '', who ?? '']);
    }
  }

  // Seating per direction: every seat of every vehicle (empty ones too), then who still has no seat that way.
  // A vehicle departs from its parking area on the seating plan (no times: they change too often to keep here).
  const person = (email: string): SeatPerson => ({ email, name: nameOf(email), area: null, travelMode: null, licence: null, vanDriver: false, rideWith: [] });
  const places = tripPlaces(d.participants);
  const areaOf = (v: { kind: string; fromPlace: string; ownerEmail: string | null }) => vehicleArea(v, places, (email) => byEmail.get(email));
  const Transport: Cell[][] = [['Direction', 'Vehicle', 'Kind', 'Departs from', 'Seat', 'Role', 'Name', 'Email']];
  for (const dir of DIRECTIONS) {
    const plan = buildSeating(dir, d.vehicles, d.seats, d.participants, person, areaOf);
    const label = dir === 'to' ? 'to Scuol' : 'back home';
    for (const v of plan.vehicles) {
      const vehicle = v.kind === 'car' ? `Car of ${v.name}` : v.name;
      v.slots.forEach((p, i) => Transport.push([label, vehicle, v.kind, v.area?.name ?? '', i + 1, i === 0 ? 'driver' : 'passenger', p?.name ?? '', p?.email ?? '']));
      for (const p of v.extra) Transport.push([label, vehicle, v.kind, v.area?.name ?? '', '', 'over capacity', p.name, p.email]);
    }
    for (const p of plan.waiting) Transport.push([label, '', '', '', '', 'waiting for a seat', p.name, p.email]);
  }

  const kitchen = buildKitchen(d.meals.map(mealOf), d.shifts, []);
  const Kitchen: Cell[][] = [['Meal', 'Menu', 'Recipe link', 'Recipe', 'Recipe servings', 'Chef', 'Help', 'Help needed', 'Cleaning', 'Cleaning needed']];
  for (const m of meals) {
    const s = kitchen.slots.find((x) => x.id === m.id)!;
    const all = isEverybodyMeal(m);
    const r = recipeOf(m);
    Kitchen.push([meal(m), all ? m.dish : m.menu, r?.kind === 'link' ? r.url : '', r?.kind === 'text' ? r.text : '', r?.kind === 'text' ? r.servings ?? '' : '',
      names(s.chef), all ? 'everybody' : names(s.cooks), all ? '' : Math.max(0, m.needCook - 1), all ? 'everybody' : names(s.cleaners), all ? '' : m.needClean]);
  }

  // As on the Shopping page: every meal with a recipe, in meal order, with the managers' shopping list (free text).
  const Shopping: Cell[][] = [['Day', 'Meal', 'Chef', 'Recipe', 'Head count', 'Shopping list']];
  for (const m of meals.filter((x) => recipeTitle(x))) {
    const chef = d.shifts.find((s) => s.mealId === m.id && s.role === 'chef')?.email;
    const r = recipeOf(m);
    Shopping.push([m.day, m.slot, chef ? nameOf(chef) : '', [recipeTitle(m), r?.kind === 'link' ? r.url : ''].filter(Boolean).join(' · '),
      eatersOf(m, d.participants).length, shoppingTextOf(m, d.shoppingLines).text]);
  }

  const Gear: Cell[][] = [['Item', 'From', 'Carried by', 'Email'], ...[...d.gear].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
    .map((g) => [g.name, g.source === 'brno' ? 'Brno office' : 'Switzerland', g.carrierEmail ? nameOf(g.carrierEmail) : '', g.carrierEmail ?? ''])];

  const tabs: Record<(typeof TAB_TITLES)[number], Cell[][]> = { Attendees, Rooms, Transport, Kitchen, Shopping, Gear };
  return TAB_TITLES.map((title) => ({ title, rows: tabs[title] }));
}

/** SHA-256 of the workbook's values: equal hashes mean nothing changed since the last write. */
export async function workbookHash(tabs: Tab[]): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(tabs)));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

