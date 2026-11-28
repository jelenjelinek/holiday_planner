import { Button, Nav } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { useSubmitFade } from '../../components/SubmitFade';
import { ExcelButton } from './ExcelButton';

const PAGES = [
  ['', 'overview'], ['invitations', 'invitations'], ['attendees', 'attendees'], ['transport', 'transport'],
  ['accommodation', 'accommodation'], ['kitchen', 'kitchen'], ['shopping', 'shopping'], ['activities', 'activities'],
] as const;

export function ManagerLayout() {
  const { t } = useTranslation();
  const fade = useSubmitFade();
  return (
    <div className="d-flex gap-4">
      <Nav className="manager-nav flex-column">
        {PAGES.map(([path, key]) => (
          <Nav.Link key={key} as={NavLink} to={path ? `/manager/${path}` : "/manager"} end={path === ''}>{t(`m.nav.${key}`)}</Nav.Link>
        ))}
        <ExcelButton />
        {/* Leave the organisers' rooms: a button like "Update my Excel" in the dark ink, fading back to the house. */}
        <div className="mt-3 px-2">
          <Button size="sm" variant="secondary" className="w-100" onClick={() => fade(t('m.exitFade'))}>{t('m.nav.exit')}</Button>
        </div>
      </Nav>
      <div className="flex-grow-1" style={{ minWidth: 0 }}><Outlet /></div>
    </div>
  );
}
