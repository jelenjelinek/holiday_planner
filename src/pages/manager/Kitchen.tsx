import { Badge, Button, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { isEverybodyMeal, menuNeedsSync } from '../../../shared/constants';
import { useKitchen } from '../../api/hooks';
import { downloadXlsx } from '../../lib/xlsx';

export function Kitchen() {
  const { t } = useTranslation();
  const k = useKitchen();
  if (!k.data) return null;
  const slots = k.data.slots;
  const exportShifts = () =>
    downloadXlsx('kitchen-shifts.xlsx', [t('m.meal'), t('m.time'), t('m.dish'), t('m.menu'), t('m.chef'), t('m.cooks'), t('m.cleaners')],
      slots.map((s) => [`${t(`days.${s.day}`)} ${s.slot}`, s.time, s.dish, s.menu ?? '', s.chef.join(', '), s.cooks.join(', '), s.cleaners.join(', ')]));
  return (
    <Stack gap={3}>
      <div className="d-flex align-items-center">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.kitchen')}</h1>
        <Button onClick={() => void exportShifts()}>{t('m.export')}</Button>
      </div>
      <Card>
        <Table className="mb-0 align-middle">
          <thead><tr><th>{t('m.meal')}</th><th>{t('m.chef')}</th><th>{t('m.cooks')}</th><th>{t('m.cleaners')}</th></tr></thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id}>
                <td><div className="fw-semibold">{t(`days.${s.day}`)} · {s.slot} {s.time}</div><div className="small">{t('m.plannedDish')}: {s.dish}</div>
                  {s.menu && <div className="small">{t('m.menu')}: {s.menu}{menuNeedsSync(s) && <Badge bg="warning" className="ms-2">{t('m.menuChanged')}</Badge>}</div>}</td>
                <td>{s.chef.join(', ') || '—'}</td>
                <td>{s.cooks.length}/{s.needCook} <span className="small">{s.cooks.join(', ')}</span></td>
                <td>{isEverybodyMeal(s) ? t('q.everybody') : <>{s.cleaners.length}/{s.needClean} <span className="small">{s.cleaners.join(', ')}</span></>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {k.data.missing.length > 0 && (
        <Card body>
          <h2 className="h5">{t('m.missingShifts')}</h2>
          {k.data.missing.map((m) => <div key={m.email}>{m.email} {m.needs.map((n) => <Badge key={n} bg="warning" className="ms-1">{t(n === 'cook' ? 'm.needCook' : 'm.needClean')}</Badge>)}</div>)}
        </Card>
      )}
    </Stack>
  );
}
