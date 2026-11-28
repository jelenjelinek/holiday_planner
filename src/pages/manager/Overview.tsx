import { Alert, Button, ButtonGroup, Card, Col, Row, Stack, Table } from 'react-bootstrap';
import { useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { Trip } from '../../../shared/types';
import { calendarDay, dayPct, dragTo, sliderSpan } from '../../lib/registration';
import { errorText } from '../../lib/errors';
import { useMenuSynced, useOverview, useTrip, useUpdateTrip } from '../../api/hooks';

export function Overview() {
  const { t, i18n } = useTranslation();
  const o = useOverview();
  const trip = useTrip();
  const update = useUpdateTrip();
  const synced = useMenuSynced();
  if (!o.data || !trip.data) return null;
  // The three invitation statuses (as on Invitations), then what is still missing among people coming.
  const stats = [
    ['invited', o.data.invited], ['going', o.data.going], ['notGoing', o.data.notGoing],
    ['missingShifts', o.data.missingShifts], ['withoutBed', o.data.withoutBed], ['withoutSeat', o.data.withoutSeat],
  ] as const;
  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.overview')}</h1>
      <Row className="g-3">
        {stats.map(([k, v]) => (
          <Col md={4} key={k}><Card body className="sg-stat"><div className="stat">{v}</div><div className="stat-label">{t(`m.${k}`)}</div></Card></Col>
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
  const { t, i18n } = useTranslation();
  // Dragging the handles changes a draft; nothing is saved until the manager confirms (or it is cancelled).
  const saved = { opens: Date.parse(trip.registrationOpens), closes: Date.parse(trip.registrationCloses) };
  const [draft, setDraft] = useState<{ opens: number; closes: number } | null>(null);
  const dates = draft ?? saved;
  const span = sliderSpan(saved.opens, saved.closes, Date.parse(trip.startDate));
  const days = calendarDay(span.max, span.min);
  const dayOf = (ms: number) => calendarDay(ms, span.min);
  const iso = (ms: number) => new Date(ms).toISOString();
  const changed = !!draft && (draft.opens !== saved.opens || draft.closes !== saved.closes);
  // Dates <-> percent of the bar (by calendar day, the same for the handles and today), and a pointer position -> a day.
  const pct = (ms: number) => dayPct(ms, span);
  const bar = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<'opens' | 'closes' | null>(null);
  const dayAt = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * days);
  };
  const moveTo = (edge: 'opens' | 'closes', day: number) => setDraft(dragTo(edge, Math.min(days, Math.max(0, day)), dates, span.min));
  const fmtShort = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  const state = trip.registration;
  const mode = trip.registrationOverride ?? 'auto';
  // Until one is pressed, registration follows the dates. Pressing the one that is on again goes back to the dates.
  const modes = [['open', 'm.openNow'], ['closed', 'm.closeNow']] as const;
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
          {/* The registration window as Design's editable timeline: drag a handle, or use the keys (arrows: a day,
              Page Up/Down: a week, Home/End: the ends of the bar). Nothing is saved until the manager confirms with
              the buttons beside it (the handles show the new dates). */}
          <div className="d-flex align-items-center gap-3 flex-wrap">
          <div className={`status-timeline is-editable flex-grow-1${dragging ? ' is-dragging' : ''}`} ref={bar}
            style={{ '--from': `${pct(dates.opens)}%`, '--to': `${pct(dates.closes)}%`, '--pos': `${pct(Date.now())}%` } as CSSProperties}>
            <span className="status-timeline-range" />
            <span className="status-timeline-today"><span className="status-timeline-today-label">{t('m.statusToday')}</span></span>
            {(['opens', 'closes'] as const).map((edge) => (
              <button key={edge} type="button" role="slider" data-edge={edge} disabled={busy}
                className={`status-handle${dragging === edge ? ' is-dragging' : ''}`}
                aria-label={t(edge === 'opens' ? 'm.sliderOpens' : 'm.sliderCloses')} aria-valuemin={0} aria-valuemax={days}
                aria-valuenow={dayOf(dates[edge])} aria-valuetext={fmt(iso(dates[edge]))}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(edge); }}
                onPointerMove={(e) => { if (dragging === edge) moveTo(edge, dayAt(e.clientX)); }}
                onPointerUp={(e) => { e.currentTarget.releasePointerCapture(e.pointerId); setDragging(null); }}
                onPointerCancel={() => setDragging(null)}
                onKeyDown={(e) => {
                  const now = dayOf(dates[edge]);
                  const to = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, PageDown: now - 7, PageUp: now + 7, Home: 0, End: days }[e.key];
                  if (to === undefined) return;
                  e.preventDefault();
                  moveTo(edge, to);
                }}>
                <span className="status-handle-label">{fmtShort(dates[edge])}</span>
              </button>
            ))}
          </div>
          <div className="d-flex gap-2">
            <Button size="sm" disabled={busy || !changed} onClick={() => onDates({ registrationOpens: iso(dates.opens), registrationCloses: iso(dates.closes) }, () => setDraft(null))}>{t('m.sliderSave')}</Button>
            <Button size="sm" variant="outline-secondary" disabled={busy || !changed} onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          </div>
          </div>
          {error != null && <Alert variant="warning" className="mt-2 mb-0">{errorText(t, error)}</Alert>}
        </div>
        <div className="status-actions">
          <span className="status-actions-label">{t('m.statusMode')}</span>
          <ButtonGroup>
            {modes.map(([value, label]) => (
              <Button key={label} variant={trip.registrationOverride === value ? 'primary' : 'outline-primary'} disabled={busy}
                aria-pressed={trip.registrationOverride === value} onClick={() => onMode(trip.registrationOverride === value ? null : value)}>
                {/* The pressed one says the state ("Open", "Closed"); the other says what it would do. */}
                {t(trip.registrationOverride === value ? (value === 'open' ? 'm.openState' : 'm.closedState') : label)}
              </Button>
            ))}
          </ButtonGroup>
          <span className="status-note">{t(`m.modeNote.${mode}`)}</span>
        </div>
      </Card.Body>
    </Card>
  );
}
