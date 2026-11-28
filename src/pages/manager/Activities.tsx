import { Badge, Card, Col, Row, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { ACTIVITIES } from '../../../shared/constants';
import type { AttendeeRow } from '../../../shared/types';
import { useAttendees } from '../../api/hooks';

/**
 * Activities: everyone coming, grouped by what they plan to do. On top, the company-wide ski days (Sunday and
 * Tuesday) with who wants a ski pass for both days, one day or none, and how many day passes that makes.
 */
export function Activities() {
  const { t } = useTranslation();
  const list = useAttendees();
  if (!list.data) return null;
  // Only people coming; the list is already alphabetical by the name everyone sees.
  const going = list.data.filter((r) => r.going === 'yes');
  const pass = (d: 0 | 1 | 2 | null) => going.filter((r) => r.skipassDays === d);
  const dayPasses = 2 * pass(2).length + pass(1).length;
  const groups = ACTIVITIES.map((a) => ({ a, people: going.filter((r) => r.activities.includes(a)) }))
    .sort((x, y) => y.people.length - x.people.length || ACTIVITIES.indexOf(x.a) - ACTIVITIES.indexOf(y.a));
  const chosen = groups.filter((g) => g.people.length > 0);
  const nobody = groups.filter((g) => g.people.length === 0);
  const noActivity = going.filter((r) => r.activities.length === 0);

  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.activities')}</h1>

      <Card>
        <Card.Header className="act-head">
          <h2 className="h5 mb-0">{t('m.actSkiDays')}</h2>
          <span className="small">{t('m.actPasses', { count: dayPasses })}</span>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            {([2, 1, 0] as const).map((d) => (
              <Col md={4} key={d}>
                <div className="act-label">{t(`m.actPass${d}`)} <Badge bg="light" text="dark" className="border">{pass(d).length}</Badge></div>
                <Names people={pass(d)} />
              </Col>
            ))}
          </Row>
          {pass(null).length > 0 && (
            <div className="mt-3 small"><span className="fw-semibold">{t('m.actNotAnswered')}:</span> {pass(null).map(name).join(', ')}</div>
          )}
        </Card.Body>
      </Card>

      <Row className="g-3">
        {chosen.map(({ a, people }) => (
          <Col md={6} lg={4} key={a}>
            <Card className="h-100">
              <Card.Header className="act-head">
                <h2 className="h6 mb-0 fw-bold">{t(`activities.${a}`)}</h2>
                <Badge bg="primary">{people.length}</Badge>
              </Card.Header>
              <Card.Body>{a === 'other' ? <OtherPlans people={people} /> : <Names people={people} />}</Card.Body>
            </Card>
          </Col>
        ))}
      </Row>
      {chosen.length === 0 && <Card body>{t('m.actNone')}</Card>}

      {(nobody.length > 0 || noActivity.length > 0) && (
        <div className="small">
          {nobody.length > 0 && <div><span className="fw-semibold">{t('m.actNobody')}:</span> {nobody.map((g) => t(`activities.${g.a}`)).join(', ')}</div>}
          {noActivity.length > 0 && <div><span className="fw-semibold">{t('m.actNoChoice')}:</span> {noActivity.map(name).join(', ')}</div>}
        </div>
      )}
    </Stack>
  );
}

/** The name everyone sees (the nickname from the employee list, see worker/services/people.ts). */
const name = (r: AttendeeRow) => r.name;

/** "Other": what each person wrote, by name ("Alfi: curling"). */
function OtherPlans({ people }: { people: AttendeeRow[] }) {
  return (
    <ul className="list-unstyled mb-0 small">
      {people.map((r) => <li key={r.email}><span className="fw-semibold">{name(r)}</span>{r.activityOther ? `: ${r.activityOther}` : ''}</li>)}
    </ul>
  );
}

function Names({ people }: { people: AttendeeRow[] }) {
  if (people.length === 0) return <div className="small text-body-secondary">—</div>;
  return <div className="act-people">{people.map((r) => <span key={r.email} className="act-person">{name(r)}</span>)}</div>;
}
