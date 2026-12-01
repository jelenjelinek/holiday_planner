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
        {/* Leave the organisers' rooms: a button like "Update my Excel" in the dark ink. Back to the house the way the
            brand in the top bar goes (a plain link to "/", no fade). */}
        <div className="mt-3 px-2">
          <Link to="/" className="btn btn-sm btn-secondary w-100">{t('m.nav.exit')}</Link>
        </div>
      </Nav>
      <div className="flex-grow-1" style={{ minWidth: 0 }}><Outlet /></div>
    </div>
  );
}
