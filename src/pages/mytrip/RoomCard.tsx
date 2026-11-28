import { Badge, Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Participant, People, Trip } from '../../../shared/types';
import { useBedHolds, useBeds, useMyRoommates } from '../../api/hooks';
import { FLOOR_PLANS } from '../questionnaire/housePlans';

/** My room: name, bed, who else sleeps there, beds held for my roommates, and the floor plan with the room marked. */
export function RoomCard({ p, trip, people }: { p: Participant; trip: Trip; people: People }) {
  const { t } = useTranslation();
  const beds = useBeds();
  const holds = useBedHolds();
  const wishes = useMyRoommates();
  const mine = beds.data?.find((b) => b.email === p.email);
  const room = mine && trip.rooms.find((r) => r.id === mine.roomId);
  const nameOf = (e: string) => people[e] ?? e.split('@')[0]!;
  if (!beds.data) return <Card body className="h-100" />;
  if (!mine || !room) {
    return (
      <Card body className="h-100">
        <h2 className="h5">{t('trip.myRoom')}</h2>
        <p>{t('trip.noBed')}</p>
        <Link to="/questionnaire?step=sleep" className="small">{t('trip.change')}</Link>
      </Card>
    );
  }
  const floor = t(`floors.${room.floor}`, { defaultValue: room.floor });
  const mates = beds.data.filter((b) => b.roomId === room.id && b.email !== p.email);
  const held = (holds.data ?? []).filter((h) => h.roomId === room.id);
  const total = room.beds + room.extraBeds;
  const free = total - mates.length - 1 - held.length;
  const plan = FLOOR_PLANS[`${room.building}|${room.floor}`];
  const area = plan?.areas[room.id];
  return (
    <Card body className="h-100">
      <h2 className="h5">{t('trip.myRoom')}</h2>
      <div className="trip-room">
        <div>
          <div className="trip-room-name">{room.name}</div>
          <div className="small">
            {room.building} · {floor} · {t('trip.bedN', { n: mine.bedIndex + 1 })}{mine.bedIndex >= room.beds && <> ({t('q.bedExtra')})</>}
            {room.ladiesOnly && <> · {t('q.ladiesOnly')}</>}
          </div>
          <div className="fw-semibold mt-3 mb-1">{t('trip.inRoom')}</div>
          <div className="d-flex flex-wrap gap-1">
            <Badge bg="primary">{nameOf(p.email)}</Badge>
            {mates.map((m) => <Badge key={m.email} bg="light" text="dark" className="border">{nameOf(m.email)}</Badge>)}
            {held.map((h) => <span key={h.forEmail} className="badge trip-held">{t('trip.heldFor', { name: nameOf(h.forEmail) })}</span>)}
          </div>
          <div className="small mt-2">{t('q.bedsFree', { free: Math.max(free, 0), total })}</div>
          {(wishes.data?.emails.length ?? 0) > 0 && (
            <>
              <div className="fw-semibold mt-3 mb-1">{t('trip.companions')}</div>
              <div className="d-flex flex-wrap gap-1">
                {wishes.data!.emails.map((e) => <Badge key={e} bg="light" text="dark" className="border fw-normal">{nameOf(e)}</Badge>)}
              </div>
            </>
          )}
        </div>
        {plan && area && (
          <div className="floor-plan" style={{ aspectRatio: `${plan.width} / ${plan.height}` }}>
            <img src={plan.src} alt={t('q.planAlt', { building: room.building, floor })} />
            <div className="plan-room plan-mine" style={{ left: `${area[0]}%`, top: `${area[1]}%`, width: `${area[2]}%`, height: `${area[3]}%` }}>
              <span>{room.name}</span>
            </div>
          </div>
        )}
      </div>
      <Link to="/questionnaire?step=sleep" className="small d-inline-block mt-2">{t('trip.change')}</Link>
    </Card>
  );
}
