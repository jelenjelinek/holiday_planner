import { Button, ButtonGroup, Card, Col, Row, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useOverview, useTrip, useUpdateTrip } from '../../api/hooks';

export function Overview() {
  const { t, i18n } = useTranslation();
  const o = useOverview();
  const trip = useTrip();
  const update = useUpdateTrip();
  if (!o.data || !trip.data) return null;
  const stats = [
    ['invited', o.data.invited], ['registered', o.data.registered], ['inProgress', o.data.inProgress], ['notStarted', o.data.notStarted],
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
