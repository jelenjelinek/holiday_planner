// Beds held for roommates. When someone has a bed and wishes colleagues as roommates, free beds in their room are
// held for those colleagues until they pick a bed. Holds are derived from beds and wishes (not stored), so they follow
// every change: a colleague taking any bed, the holder moving room or changing wishes. A bed is held only where the
// colleague may sleep (snorers and non-snorers apart, see shared/rooms.ts); someone who has not answered yet fits.
import { fitsRoom, mayUseLadiesRoom, roomSleep } from '../../shared/rooms';

export interface BedHold { roomId: string; bedIndex: number; forEmail: string; byEmail: string }
interface RoomIn { id: string; beds: number; extraBeds: number; ladiesOnly: boolean }
interface BedIn { roomId: string; bedIndex: number; email: string }
interface WishIn { email: string; wishEmail: string }
interface PersonIn { email: string; going: string | null; ladiesRoom: boolean | null; snores?: boolean }

export function bedHolds(rooms: RoomIn[], beds: BedIn[], wishes: WishIn[], people: PersonIn[]): BedHold[] {
  const bedOf = new Map(beds.map((b) => [b.email, b]));
  const person = new Map(people.map((p) => [p.email, p]));
  const used = new Set(beds.map((b) => `${b.roomId}/${b.bedIndex}`));
  const holds: BedHold[] = [];
  const holders = [...new Set(wishes.map((w) => w.email))].filter((e) => bedOf.has(e)).sort();
  const sleep = roomSleep(beds, (e) => !!person.get(e)?.snores);
  for (const by of holders) {
    const mine = bedOf.get(by)!;
    const room = rooms.find((r) => r.id === mine.roomId);
    if (!room) continue;
    for (const w of wishes.filter((x) => x.email === by)) {
      const them = person.get(w.wishEmail);
      if (!w.wishEmail.includes('@') || bedOf.has(w.wishEmail) || holds.some((h) => h.forEmail === w.wishEmail)) continue;
      if (them?.going === 'no') continue;
      if (them && !fitsRoom(sleep[room.id], !!them.snores)) continue;
      // A ladies-only room holds beds only for colleagues who answered yes to it (the wish itself stays).
      if (room.ladiesOnly && !mayUseLadiesRoom(them)) continue;
      const free = Array.from({ length: room.beds + room.extraBeds }, (_, i) => i).find((i) => !used.has(`${room.id}/${i}`));
      if (free === undefined) break;
      used.add(`${room.id}/${free}`);
      holds.push({ roomId: room.id, bedIndex: free, forEmail: w.wishEmail, byEmail: by });
    }
  }
  return holds;
}
