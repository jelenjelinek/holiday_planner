import { Badge } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { roomKind, type RoomSleep } from '../../shared/rooms';

/** A room's small snoring mark: "Zzz snoring room", "non-snoring room", or "mixed" (nothing for an empty room). */
export function RoomSleepMark({ sleep }: { sleep: RoomSleep | undefined }) {
  const { t } = useTranslation();
  const kind = roomKind(sleep);
  if (!kind) return null;
  return (
    <Badge bg={kind === 'mixed' ? 'warning' : 'light'} text={kind === 'mixed' ? undefined : 'dark'} className="border fw-normal" title={t(`q.roomKindTitle.${kind}`)}>
      {kind === 'snoring' && <span aria-hidden="true">Zzz </span>}{t(`q.roomKind.${kind}`)}
    </Badge>
  );
}
