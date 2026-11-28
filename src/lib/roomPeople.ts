import type { BedHold, BedTaken } from '../../shared/types';

/**
 * Who is in my room besides me (person ids, by bed) and the beds still held for colleagues I wished for. A colleague
 * who has taken a bed in the room is a room mate, never also a hold.
 */
export function roomPeople(beds: BedTaken[], holds: BedHold[], roomId: string, myId: string | undefined) {
  const mates = beds.filter((b) => b.roomId === roomId && b.person !== myId).sort((a, b) => a.bedIndex - b.bedIndex).map((b) => b.person);
  const held = holds.filter((h) => h.roomId === roomId && !mates.includes(h.forPerson) && h.forPerson !== myId).map((h) => h.forPerson);
  return { mates, held };
}
