import { Nav } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';

const PAGES = [
  ['', 'overview'], ['invitations', 'invitations'], ['attendees', 'attendees'], ['transport', 'transport'],
  ['kitchen', 'kitchen'], ['accommodation', 'accommodation'], ['activities', 'activities'], ['shopping', 'shopping'],
] as const;

export function ManagerLayout() {
  const { t } = useTranslation();
  return (
    <div className="d-flex gap-4">
      <Nav className="manager-nav flex-column">
        {PAGES.map(([path, key]) => (
          <Nav.Link key={key} as={NavLink} to={path ? `/manager/${path}` : "/manager"} end={path === ''}>{t(`m.nav.${key}`)}</Nav.Link>
        ))}
      </Nav>
      <div className="flex-grow-1" style={{ minWidth: 0 }}><Outlet /></div>
    </div>
  );
}
