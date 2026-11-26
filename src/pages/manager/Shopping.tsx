import { Button, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useShopping } from '../../api/hooks';
import { downloadXlsx } from '../../lib/xlsx';

export function Shopping() {
  const { t } = useTranslation();
  const s = useShopping();
  if (!s.data) return null;
  const shops = [...new Set(s.data.map((r) => r.shop))];
  const exportList = () =>
    downloadXlsx('shopping-list.xlsx', [t('m.shop'), t('m.item'), t('m.qty'), t('m.unit'), t('m.meal')],
      s.data.map((r) => [r.shop, r.item, r.qty, r.unit, r.mealIds.join(', ')]));
  return (
    <Stack gap={3}>
      <div className="d-flex align-items-center">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.shopping')}</h1>
        <Button onClick={() => void exportList()}>{t('m.export')}</Button>
      </div>
      {shops.map((shop) => (
        <Card key={shop}>
          <Card.Header className="fw-semibold">{shop}</Card.Header>
          <Table size="sm" className="mb-0">
            <tbody>
              {s.data.filter((r) => r.shop === shop).map((r) => (
                <tr key={r.item + r.unit}><td>{r.item}</td><td className="text-end" style={{ width: 120 }}>{r.qty} {r.unit}</td></tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ))}
    </Stack>
  );
}
