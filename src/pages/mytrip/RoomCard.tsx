import { Badge, Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { People, Trip } from '../../../shared/types';
import { useBedHolds, useBeds, useMe } from '../../api/hooks';
import { roomPeople } from '../../lib/roomPeople';
import { FLOOR_PLANS } from '../questionnaire/housePlans';

/** My room: name, bed, who sleeps there (everyone named alike), beds held for my roommates, and the floor plan with the room marked. */
export function RoomCard({ trip, people }: { trip: Trip; people: People }) {
  const { t } = useTranslation();
  const beds = useBeds();
  const holds = useBedHolds();
  const me = useMe();
  const myId = me.data?.id;
  const mine = beds.data?.find((b) => !!myId && b.person === myId);
  const room = mine && trip.rooms.find((r) => r.id === mine.roomId);
  const nameOf = (id: string) => people[id] ?? id;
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
  const { mates, held } = roomPeople(beds.data, holds.data ?? [], room.id, myId);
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
            <Badge bg="primary">{me.data?.name}</Badge>
            {/* A colleague who took a held bed shows like me; the hold is gone. */}
            {mates.map((m) => <Badge key={m} bg="primary">{nameOf(m)}</Badge>)}
            {held.map((h) => <span key={h} className="badge trip-held">{t('trip.heldFor', { name: nameOf(h) })}</span>)}
          </div>
          <div className="small mt-2">{t('q.bedsFree', { free: Math.max(free, 0), total })}</div>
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
