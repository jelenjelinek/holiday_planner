import { describe, expect, it } from 'vitest';
import { bedHolds } from '../worker/services/beds';

const rooms = [
  { id: 'r1', beds: 3, extraBeds: 1, ladiesOnly: false },
  { id: 'l1', beds: 2, extraBeds: 0, ladiesOnly: true },
];
const me = 'me@example.com', a = 'a@example.com', b = 'b@example.com', c = 'c@example.com';

describe('beds held for roommates', () => {
  it('holds free beds in my room for the colleagues I wish for', () => {
    const holds = bedHolds(rooms, [{ roomId: 'r1', bedIndex: 0, email: me }], [{ email: me, wishEmail: a }, { email: me, wishEmail: b }], []);
    expect(holds).toEqual([
      { roomId: 'r1', bedIndex: 1, forEmail: a, byEmail: me },
      { roomId: 'r1', bedIndex: 2, forEmail: b, byEmail: me },
    ]);
  });
  it('holds nothing until I have a bed, and nothing for someone who already has one', () => {
    expect(bedHolds(rooms, [], [{ email: me, wishEmail: a }], [])).toEqual([]);
    const beds = [{ roomId: 'r1', bedIndex: 0, email: me }, { roomId: 'r1', bedIndex: 3, email: a }];
    expect(bedHolds(rooms, beds, [{ email: me, wishEmail: a }], [])).toEqual([]);
  });
  it('skips free-text names and people not coming; a ladies-only room holds beds for those who chose one', () => {
    const wishes = [{ email: me, wishEmail: 'Someone' }, { email: me, wishEmail: a }, { email: me, wishEmail: b }];
    const people = [{ email: a, going: 'no', ladiesRoom: true }, { email: b, going: 'yes', ladiesRoom: true }];
    expect(bedHolds(rooms, [{ roomId: 'l1', bedIndex: 0, email: me }], wishes, people))
      .toEqual([{ roomId: 'l1', bedIndex: 1, forEmail: b, byEmail: me }]);
  });
  it('stops when the room is full and holds each colleague only once', () => {
    const beds = [{ roomId: 'l1', bedIndex: 0, email: me }, { roomId: 'r1', bedIndex: 0, email: c }];
    const wishes = [{ email: me, wishEmail: a }, { email: me, wishEmail: b }, { email: c, wishEmail: a }];
    const ladies = [a, b].map((email) => ({ email, going: 'yes', ladiesRoom: true }));
    const holds = bedHolds(rooms, beds, wishes, ladies);
    expect(holds.filter((h) => h.forEmail === a)).toHaveLength(1);
    expect(holds.filter((h) => h.roomId === 'l1')).toHaveLength(1);
  });
});
