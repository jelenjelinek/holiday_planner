import { useState } from 'react';
import { Badge, Button, ButtonGroup, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { withoutRestrictions } from '../../../shared/constants';
import type { AttendeeRow, AttendeeStatus } from '../../../shared/types';
import { useAttendees } from '../../api/hooks';

const FILTERS = ['all', 'registered', 'inProgress', 'notGoing'] as const;
type Filter = (typeof FILTERS)[number];
const STATUS_BADGE: Record<AttendeeStatus, string> = { registered: 'success', inProgress: 'warning', notGoing: 'secondary' };

/** Everyone who has started registering, alphabetical by surname, with their answers in short. */
export function Attendees() {
  const { t, i18n } = useTranslation();
  const list = useAttendees();
  const [filter, setFilter] = useState<Filter>('all');
  if (!list.data) return null;
  const rows = list.data;
  const count = (f: Filter) => (f === 'all' ? rows.length : rows.filter((r) => r.status === f).length);
  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  // A day not answered yet shows as "?" next to the one that is ("Sat – ?").
  const day = (v: string | null) => (v ? t(`m.daysShort.${v}`, { defaultValue: v }) : '?');
  // "27 Nov" / "27. 11." (en-GB: day before month, never the ambiguous 11/27).
  const locale = i18n.language === 'cs' ? 'cs' : 'en-GB';
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, i18n.language === 'cs' ? { day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'short' });

  return (
    <Stack gap={3}>
      <div className="d-flex align-items-center gap-3 flex-wrap mb-2">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.attendees')}</h1>
        {/* Same size as the other pages' header buttons (Export), so it lines up with them. */}
        <ButtonGroup aria-label={t('m.attFilter')}>
          {FILTERS.map((f) => (
            <Button key={f} variant={filter === f ? 'primary' : 'outline-primary'} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {t(f === 'all' ? 'm.attAll' : `m.attStatus.${f}`)} <span className="opacity-75">{count(f)}</span>
            </Button>
          ))}
        </ButtonGroup>
      </div>
      <Card>
        {shown.length === 0 ? <Card.Body>{t('m.attEmpty')}</Card.Body> : (
          <Table hover responsive className="mb-0 mgr-table attendee-table align-middle">
            <thead>
              <tr>
                <th>{t('m.attName')}</th><th>{t('m.attStatusCol')}</th><th>{t('m.attRegisteredOn')}</th><th>{t('m.attDays')}</th><th>{t('m.attFrom')}</th>
                <th>{t('m.attTravel')}</th><th>{t('m.attRoom')}</th><th>{t('m.attChef')}</th><th>{t('m.attKitchen')}</th><th>{t('m.attDiet')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.email} className={r.status === 'notGoing' ? 'text-body-secondary' : undefined}>
                  {/* One line per person: the email shows on hover over the name, the registration date next to the badge. */}
                  <td className="text-nowrap" title={r.email}><Name r={r} /></td>
                  <td><Badge bg={STATUS_BADGE[r.status]}>{t(`m.attStatus.${r.status}`)}</Badge></td>
                  {/* When the registration was submitted; the time shows on hover. */}
                  <td title={r.status === 'registered' && r.submittedAt ? t('m.attSubmittedOn', { date: new Date(r.submittedAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) }) : undefined}>
                    {r.status === 'registered' && r.submittedAt ? date(r.submittedAt) : <span className="text-body-secondary">—</span>}
                  </td>
                  {r.status === 'notGoing' ? <td colSpan={7} /> : (
                    <>
                      <td className="text-nowrap">{r.arrive || r.depart ? `${day(r.arrive)} – ${day(r.depart)}` : '—'}</td>
                      <td>{r.homePlace || '—'}</td>
                      <td><Travel r={r} /></td>
                      <td>{r.room ?? (r.status === 'registered' ? <Badge bg="warning">{t('m.attNoBed')}</Badge> : '—')}</td>
                      <td>{r.chef ? <Badge bg="primary">{t('m.attYes')}</Badge> : <span className="text-body-secondary">{t('m.attNo')}</span>}</td>
                      <td><Kitchen r={r} /></td>
                      <td className="small attendee-diet" title={diet(t, r) || undefined}>{diet(t, r) || '—'}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </Stack>
  );
}

/** Surname first (the list is ordered by it); without a name on the invite list, the nickname or the start of the email. */
function Name({ r }: { r: AttendeeRow }) {
  if (r.lastName || r.firstName) return <div><span className="fw-semibold">{r.lastName}</span> {r.firstName}</div>;
  return <span className="fw-semibold">{r.nickname || r.email.split('@')[0]}</span>;
}

function Travel({ r }: { r: AttendeeRow }) {
  const { t } = useTranslation();
  if (r.travelMode === 'car') return <>{t('m.attCar', { count: (r.carSeats ?? 4) - 1 })}</>;
  if (r.travelMode === 'ride') return <>{t(r.vanDriver ? 'm.attVan' : 'm.attLift')}</>;
  return <>—</>;
}

/** Both shifts: a quiet tick; otherwise what is still missing (only flagged once the person is registered). */
function Kitchen({ r }: { r: AttendeeRow }) {
  const { t } = useTranslation();
  if (r.cook && r.clean) return <span className="small">{t('m.attShiftsOk')}</span>;
  const missing = [!r.cook && t('m.attCooking'), !r.clean && t('m.attCleaning')].filter(Boolean).join(', ');
  return r.status === 'registered'
    ? <Badge bg="warning">{t('m.attMissing', { what: missing })}</Badge>
    : <span className="small text-body-secondary">{t('m.attMissing', { what: missing })}</span>;
}

function diet(t: (k: string) => string, r: AttendeeRow) {
  const diets = withoutRestrictions(r.diet) ? [] : r.diet.map((d) => t(`diets.${d}`));
  return [...diets, r.allergy].filter(Boolean).join(', ');
}
