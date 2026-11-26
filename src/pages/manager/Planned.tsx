import { Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Edelweiss } from '../../components/sgraffito/Ornaments';

/** Placeholder for V1 pages that are designed (see prototype/) but not built yet. */
export function Planned({ what }: { what: 'attendees' | 'transport' | 'rooms' | 'activities' }) {
  const { t } = useTranslation();
  return (
    <Card body>
      <h1 className="h3">{t(`m.nav.${what}`)}</h1>
      <div className="sg-empty">
        <Edelweiss size={88} />
        <p className="mb-0">{t('m.planned')}</p>
      </div>
    </Card>
  );
}
