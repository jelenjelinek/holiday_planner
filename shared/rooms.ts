// Who may sleep in which room. Snorers and non-snorers sleep apart: the first person in a room makes it a snoring
// or a non-snoring room, and later beds there go only to people with the same answer.

/** How many people in a room snore and how many do not. */
export interface RoomSleep { snore: number; quiet: number }
/** A room's kind from its sleepers: empty (null), snoring, non-snoring, or mixed (only by an organiser's hand). */
export type RoomKind = 'snoring' | 'quiet' | 'mixed' | null;

export const roomKind = (s: RoomSleep | undefined): RoomKind =>
  !s || s.snore + s.quiet === 0 ? null : s.snore && s.quiet ? 'mixed' : s.snore ? 'snoring' : 'quiet';

/** Whether someone who snores (or not) fits a room whose other sleepers are `others` (an empty room fits anyone). */
export const fitsRoom = (others: RoomSleep | undefined, snores: boolean) => !others || (snores ? others.quiet === 0 : others.snore === 0);

/** Sleepers per room, from the beds taken and who snores; `without` leaves someone out (me, moving within my room). */
export function roomSleep(beds: { roomId: string; email: string }[], snores: (email: string) => boolean, without?: string): Record<string, RoomSleep> {
  const out: Record<string, RoomSleep> = {};
  for (const b of beds) {
    if (b.email === without) continue;
    const s = (out[b.roomId] ??= { snore: 0, quiet: 0 });
    if (snores(b.email)) s.snore += 1; else s.quiet += 1;
  }
  return out;
}
