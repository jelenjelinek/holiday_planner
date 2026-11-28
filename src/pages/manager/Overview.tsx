import { Alert, Button, ButtonGroup, Card, Col, Form, Row, Stack, Table } from 'react-bootstrap';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { Trip } from '../../../shared/types';
import { DAY_MS, dragTo, sliderSpan, timelinePos } from '../../lib/registration';
import { errorText } from '../../lib/errors';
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
      <RegistrationStatus trip={trip.data} fmt={fmt} busy={update.isPending} error={update.error}
        onMode={(registrationOverride) => update.mutate({ registrationOverride })} onDates={(dates, done) => update.mutate(dates, { onSuccess: done })} />
    </Stack>
  );
}

/**
 * Registration: the state (pill and what it means), the dates with where today sits between them, then the three
 * modes as a footer (docs/design.md "Grouping").
 */
function RegistrationStatus({ trip, fmt, busy, error, onMode, onDates }: {
  trip: Trip; fmt: (iso: string) => string; busy: boolean; error: unknown; onMode: (mode: 'open' | 'closed' | null) => void;
  onDates: (dates: { registrationOpens: string; registrationCloses: string }, done: () => void) => void;
}) {
  const { t } = useTranslation();
  // Dragging the handles changes a draft; nothing is saved until the manager confirms (or it is cancelled).
  const saved = { opens: Date.parse(trip.registrationOpens), closes: Date.parse(trip.registrationCloses) };
  const [draft, setDraft] = useState<{ opens: number; closes: number } | null>(null);
  const dates = draft ?? saved;
  const span = sliderSpan(saved.opens, saved.closes, Date.parse(trip.startDate));
  const days = Math.round((span.max - span.min) / DAY_MS);
  const dayOf = (ms: number) => Math.round((ms - span.min) / DAY_MS);
  const iso = (ms: number) => new Date(ms).toISOString();
  const changed = !!draft && (draft.opens !== saved.opens || draft.closes !== saved.closes);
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
            <div><dt>{t('m.opens')}</dt><dd>{fmt(iso(dates.opens))}</dd></div>
            <div><dt>{t('m.closes')}</dt><dd>{fmt(iso(dates.closes))}</dd></div>
          </dl>
          <div className="status-timeline" role="img" aria-label={t('m.statusToday')}
            style={{ '--pos': `${timelinePos(iso(dates.opens), iso(dates.closes))}%` } as CSSProperties} />
          {/* The dates as two handles (plain range inputs until Design's slider lands): arrows move a day, Page Up/Down further. */}
          <div className="status-slider mt-3" style={{ maxWidth: 520 }}>
            {(['opens', 'closes'] as const).map((which) => (
              <Form.Group key={which} controlId={`reg-${which}`} className="mb-1">
                <Form.Label className="small mb-0">{t(which === 'opens' ? 'm.sliderOpens' : 'm.sliderCloses')}</Form.Label>
                <Form.Range min={0} max={days} step={1} value={dayOf(dates[which])} disabled={busy} aria-valuetext={fmt(iso(dates[which]))}
                  onChange={(e) => setDraft(dragTo(which, Number(e.target.value), dates, span.min))} />
              </Form.Group>
            ))}
          </div>
          {changed && (
            <div className="d-flex align-items-center gap-2 flex-wrap mt-2" role="status">
              <span className="small">{t('m.sliderConfirm', { opens: fmt(iso(dates.opens)), closes: fmt(iso(dates.closes)) })}</span>
              <Button size="sm" disabled={busy} onClick={() => onDates({ registrationOpens: iso(dates.opens), registrationCloses: iso(dates.closes) }, () => setDraft(null))}>{t('m.sliderSave')}</Button>
              <Button size="sm" variant="outline-secondary" disabled={busy} onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
            </div>
          )}
          {error != null && <Alert variant="warning" className="mt-2 mb-0">{errorText(t, error)}</Alert>}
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
