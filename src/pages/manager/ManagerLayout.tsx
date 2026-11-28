import { Nav } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet } from 'react-router';
import { ExcelButton } from './ExcelButton';

const PAGES = [
  ['', 'overview'], ['invitations', 'invitations'], ['attendees', 'attendees'], ['transport', 'transport'],
  ['accommodation', 'accommodation'], ['kitchen', 'kitchen'], ['shopping', 'shopping'], ['activities', 'activities'],
] as const;

export function ManagerLayout() {
  const { t } = useTranslation();
  return (
    <div className="d-flex gap-4">
      <Nav className="manager-nav flex-column">
        {PAGES.map(([path, key]) => (
          <Nav.Link key={key} as={NavLink} to={path ? `/manager/${path}` : "/manager"} end={path === ''}>{t(`m.nav.${key}`)}</Nav.Link>
        ))}
        <ExcelButton />
        {/* Leave the organisers' rooms: back to the crossroads, in front of the house (a link, so the keyboard works). */}
        <Nav.Link as={Link} to="/" className="manager-exit">{t('m.nav.exit')}</Nav.Link>
      </Nav>
      <div className="flex-grow-1" style={{ minWidth: 0 }}><Outlet /></div>
    </div>
  );
}
