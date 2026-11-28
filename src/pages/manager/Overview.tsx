import { Button, ButtonGroup, Card, Col, Row, Stack, Table } from 'react-bootstrap';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { Trip } from '../../../shared/types';
import { timelinePos } from '../../lib/registration';
import { useMenuSynced, useOverview, useTrip, useUpdateTrip } from '../../api/hooks';

export function Overview() {
  const { t, i18n } = useTranslation();
  const o = useOverview();
  const trip = useTrip();
  const update = useUpdateTrip();
  const synced = useMenuSynced();
  if (!o.data || !trip.data) return null;
  const stats = [
    ['invited', o.data.invited], ['inProgress', o.data.inProgress], ['going', o.data.going], ['notGoing', o.data.notGoing],
    ['notStarted', o.data.notStarted], ['missingShifts', o.data.missingShifts], ['withoutBed', o.data.withoutBed], ['withoutSeat', o.data.withoutSeat],
  ] as const;
  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.overview')}</h1>
      <Row className="g-3">
        {stats.map(([k, v]) => (
          <Col md={3} key={k}><Card body className="sg-stat"><div className="stat">{v}</div><div className="stat-label">{t(`m.${k}`)}</div></Card></Col>
        ))}
      </Row>
      {o.data.menuChanges.length > 0 && (
        <Card body>
          <h2 className="h5">{t('m.menuChanges')}</h2>
          <p className="small">{t('m.menuChangesHint')}</p>
          <Table size="sm" className="mb-0 align-middle">
            <tbody>
              {o.data.menuChanges.map((m) => (
                <tr key={m.mealId}>
                  <td className="fw-semibold text-nowrap">{t(`days.${m.day}`)} · {t(`slots.${m.slot}`, { defaultValue: m.slot })}</td>
                  <td>{m.menu}</td>
                  <td className="small text-nowrap">{t('m.menuBy', { name: m.changedBy, when: fmt(m.changedAt) })}</td>
                  <td className="text-end"><Button size="sm" variant="outline-primary" disabled={synced.isPending} onClick={() => synced.mutate(m.mealId)}>{t('m.menuSynced')}</Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <RegistrationStatus trip={trip.data} fmt={fmt} busy={update.isPending} onMode={(registrationOverride) => update.mutate({ registrationOverride })} />
    </Stack>
  );
}

/**
 * Registration: the state (pill and what it means), the dates with where today sits between them, then the three
 * modes as a footer (docs/design.md "Grouping").
 */
function RegistrationStatus({ trip, fmt, busy, onMode }: {
  trip: Trip; fmt: (iso: string) => string; busy: boolean; onMode: (mode: 'open' | 'closed' | null) => void;
}) {
  const { t } = useTranslation();
  const state = trip.registration;
  const mode = trip.registrationOverride ?? 'auto';
  const modes = [[null, 'm.auto'], ['open', 'm.openNow'], ['closed', 'm.closeNow']] as const;
  return (
    <Card className="status-card">
      <Card.Body>
        <div className="status-head">
          <h2 className="h5">{t('m.window')}</h2>
          <span className={`status-pill is-${state}`}>{t(`m.statusPill.${state}`)}</span>
          <span className="status-note">{t(`m.statusNote.${state}`)}</span>
        </div>
        <div>
          <dl className="status-dates">
            <div><dt>{t('m.opens')}</dt><dd>{fmt(trip.registrationOpens)}</dd></div>
            <div><dt>{t('m.closes')}</dt><dd>{fmt(trip.registrationCloses)}</dd></div>
          </dl>
          <div className="status-timeline" role="img" aria-label={t('m.statusToday')}
            style={{ '--pos': `${timelinePos(trip.registrationOpens, trip.registrationCloses)}%` } as CSSProperties} />
        </div>
        <div className="status-actions">
          <span className="status-actions-label">{t('m.statusMode')}</span>
          <ButtonGroup>
            {modes.map(([value, label]) => (
              <Button key={label} variant={trip.registrationOverride === value ? 'primary' : 'outline-primary'} disabled={busy}
                aria-pressed={trip.registrationOverride === value} onClick={() => onMode(value)}>{t(label)}</Button>
            ))}
          </ButtonGroup>
          <span className="status-note">{t(`m.modeNote.${mode}`)}</span>
        </div>
      </Card.Body>
    </Card>
  );
}
