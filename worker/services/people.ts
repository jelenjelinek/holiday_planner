// What the app calls people. One rule for every answer that shows a person: the nickname from the employee list,
// else the nickname the person typed, else the first name from the list, else the part of the email before "@".
// Names that would be the same get the surname's initial (then a number), so every label stays unique.
// Attendees never see their colleagues' emails: answers to them carry an opaque person id (a keyed hash of the email)
// next to the display name; managers' own endpoints keep emails, which their actions are keyed by.
import { eq } from 'drizzle-orm';
import * as t from '../db/schema';
import type { Db } from '../env';

export interface EmployeeName { email: string; firstName: string; lastName: string; nickname: string | null }
export interface ParticipantName { email: string; nickname: string | null }

const localPart = (email: string) => (email.includes('@') ? email.split('@')[0]! : email);
const fold = (s: string) => s.normalize('NFC').toLocaleLowerCase('cs');

/** Display name per email for everyone on the list or registered (see the rule above). */
export function displayNames(employees: EmployeeName[], participants: ParticipantName[]): Map<string, string> {
  const emp = new Map(employees.map((e) => [e.email, e]));
  const own = new Map(participants.map((p) => [p.email, p.nickname]));
  const emails = [...new Set([...emp.keys(), ...own.keys()])].sort();
  const names = new Map(emails.map((email) => {
    const e = emp.get(email);
    return [email, e?.nickname?.trim() || own.get(email)?.trim() || e?.firstName?.trim() || localPart(email)] as const;
  }));
  const clashes = () => {
    const by = new Map<string, string[]>();
    for (const [email, name] of names) by.set(fold(name), [...(by.get(fold(name)) ?? []), email]);
    return [...by.values()].filter((group) => group.length > 1);
  };
  for (const group of clashes()) {
    for (const email of group) {
      const initial = Array.from(emp.get(email)?.lastName?.trim() ?? '')[0];
      if (initial) names.set(email, `${names.get(email)} ${initial.toLocaleUpperCase('cs')}.`);
    }
  }
  for (const group of clashes()) group.forEach((email, i) => { if (i > 0) names.set(email, `${names.get(email)} ${i + 1}`); });
  return names;
}

const keys = new Map<string, Promise<CryptoKey>>();

/** The key for person ids: generated on first use and kept in D1 (app_secrets), so ids stay the same. */
async function personKey(db: Db): Promise<CryptoKey> {
  const read = async () => (await db.select().from(t.appSecrets).where(eq(t.appSecrets.name, 'person-ids')))[0]?.value;
  let value = await read();
  if (!value) {
    const random = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await db.insert(t.appSecrets).values({ name: 'person-ids', value: random }).onConflictDoNothing();
    value = (await read())!;
  }
  if (!keys.has(value)) {
    keys.set(value, crypto.subtle.importKey('raw', new TextEncoder().encode(value), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  }
  return keys.get(value)!;
}

const b64url = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export interface PeopleIndex {
  /** Display name of an email (anyone not known: the part before "@", or the text itself). */
  nameOf: (email: string) => string;
  /** Opaque id of a known person's email, or null. */
  idOf: (email: string) => string | null;
  /** The email behind a person id, or undefined. */
  emailOf: (id: string) => string | undefined;
  /** Everyone known, as id -> display name (attendees' People). */
  byId: Record<string, string>;
  /** Person ids of everyone invited (active on the employee list), for the roommate and ride pickers. */
  invited: string[];
}

/** Everyone on the employee list (active or not) or registered for this trip, with names and ids. */
export async function loadPeople(db: Db, tripId: string): Promise<PeopleIndex> {
  const [employees, participants, key] = await Promise.all([
    db.select({ email: t.employees.email, firstName: t.employees.firstName, lastName: t.employees.lastName, nickname: t.employees.nickname, active: t.employees.active }).from(t.employees),
    db.select({ email: t.participants.email, nickname: t.participants.nickname }).from(t.participants).where(eq(t.participants.tripId, tripId)),
    personKey(db),
  ]);
  const names = displayNames(employees, participants);
  const ids = new Map<string, string>();
  await Promise.all([...names.keys()].map(async (email) => { ids.set(email, await idWith(key, email)); }));
  const emails = new Map([...ids].map(([email, id]) => [id, email]));
  // The People list offers the invite list and everyone registered; people dropped from the list keep their name.
  const listed = new Set([...employees.filter((e) => e.active).map((e) => e.email), ...participants.map((p) => p.email)]);
  return {
    nameOf: (email) => names.get(email) ?? localPart(email),
    idOf: (email) => ids.get(email) ?? null,
    emailOf: (id) => emails.get(id),
    byId: Object.fromEntries([...listed].map((email) => [ids.get(email)!, names.get(email)!])),
    invited: employees.filter((e) => e.active).map((e) => ids.get(e.email)!),
  };
}

/** The person id of one email (for someone not yet on the list or registered, e.g. on their first visit). */
export async function personIdOf(db: Db, email: string): Promise<string> {
  return idWith(await personKey(db), email);
}

const idWith = async (key: CryptoKey, email: string) => `p${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(email))).slice(0, 16)}`;

/** A kitchen built on emails (services/kitchen.ts) with every person as an id, for the API. */
export function kitchenByPerson<S extends { chef: string[]; cooks: string[]; cleaners: string[] }>(
  k: { slots: S[]; missing: { email: string; needs: ('cook' | 'clean')[] }[] }, people: PeopleIndex,
) {
  const ids = (emails: string[]) => emails.map((e) => people.idOf(e)!).filter(Boolean);
  return {
    slots: k.slots.map((s) => ({ ...s, chef: ids(s.chef), cooks: ids(s.cooks), cleaners: ids(s.cleaners) })),
    missing: k.missing.map(({ email, needs }) => ({ person: people.idOf(email)!, needs })),
  };
}

/** A stored wish (an email, or a name as typed) as attendees see it: the person id when it is someone known. */
export const wishOut = (people: PeopleIndex, wish: string) => people.idOf(wish) ?? wish;

/** A wish as sent: a person id from People becomes that email; an email is kept (lower case); anything else as typed. */
export const wishIn = (people: PeopleIndex, entry: string) => people.emailOf(entry) ?? (entry.includes('@') ? entry.toLowerCase() : entry);
