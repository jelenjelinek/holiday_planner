import { Button, ButtonGroup, Card, Col, Row, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useMenuSynced, useOverview, useTrip, useUpdateTrip } from '../../api/hooks';

export function Overview() {
  const { t, i18n } = useTranslation();
  const o = useOverview();
  const trip = useTrip();
  const update = useUpdateTrip();
  const synced = useMenuSynced();
  if (!o.data || !trip.data) return null;
  const stats = [
    ['invited', o.data.invited], ['registered', o.data.registered], ['inProgress', o.data.inProgress], ['notGoing', o.data.notGoing], ['notStarted', o.data.notStarted],
    ['going', o.data.going], ['missingShifts', o.data.missingShifts], ['withoutBed', o.data.withoutBed], ['withoutSeat', o.data.withoutSeat],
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
      <Card body>
        <h2 className="h5">{t('m.window')} · {t(`reg.${trip.data.registration}`)}</h2>
        <p className="mb-2">{t('m.opens')}: {fmt(trip.data.registrationOpens)} · {t('m.closes')}: {fmt(trip.data.registrationCloses)}</p>
        <ButtonGroup>
          <Button variant={trip.data.registrationOverride === 'open' ? 'primary' : 'outline-primary'} onClick={() => update.mutate({ registrationOverride: 'open' })}>{t('m.openNow')}</Button>
          <Button variant={trip.data.registrationOverride === 'closed' ? 'primary' : 'outline-primary'} onClick={() => update.mutate({ registrationOverride: 'closed' })}>{t('m.closeNow')}</Button>
          <Button variant={trip.data.registrationOverride === null ? 'primary' : 'outline-primary'} onClick={() => update.mutate({ registrationOverride: null })}>{t('m.auto')}</Button>
        </ButtonGroup>
      </Card>
    </Stack>
  );
}
