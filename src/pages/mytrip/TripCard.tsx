import type { ReactNode } from 'react';
import { Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

/**
 * A My trip card: its content, then "Change in the questionnaire" pinned to the bottom-left corner, so the link sits in
 * the same place on every card of a row however long the content is.
 */
export function TripCard({ change, children }: { change?: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Card className="h-100">
      <Card.Body className="d-flex flex-column">
        {children}
        {change && <Link to={change} className="small mt-auto pt-3 align-self-start">{t('trip.change')}</Link>}
      </Card.Body>
    </Card>
  );
}
