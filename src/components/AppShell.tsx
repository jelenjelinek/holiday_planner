import type { ReactNode } from 'react';
import { Button, ButtonGroup, Container, Nav, Navbar } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import type { Me } from '../../shared/types';
import { logout, useTrip } from '../api/hooks';
import { tripYear } from '../lib/tripYear';
import { LANGS } from '../i18n';
import { AlpFrieze, SunRosette } from './sgraffito/Ornaments';

export function AppShell({ me, children }: { me: Me; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const trip = useTrip();
  return (
    <>
      <Navbar className="app-top" expand>
        <Container fluid className="px-4">
          {/* Always back to the first questionnaire step (answers are kept). */}
          <Navbar.Brand as={Link} to="/questionnaire?step=attend">
            <SunRosette size={30} />
            {t('app.trip', { year: tripYear(trip.data?.startDate) })}
          </Navbar.Brand>
          <Nav className="me-auto">
            <Nav.Link as={NavLink} to="/questionnaire">{t('nav.questionnaire')}</Nav.Link>
            <Nav.Link as={NavLink} to="/my-trip">{t('nav.myTrip')}</Nav.Link>
            {me.isManager && <Nav.Link as={NavLink} to="/manager">{t('nav.manager')}</Nav.Link>}
          </Nav>
          <ButtonGroup size="sm" className="me-3" aria-label="Language">
            {LANGS.map((l) => (
              <Button key={l} variant={i18n.language === l ? 'primary' : 'outline-primary'} onClick={() => void i18n.changeLanguage(l)}>
                {l.toUpperCase()}
              </Button>
            ))}
          </ButtonGroup>
          <span className="small me-3">{me.email}</span>
          <Button size="sm" variant="outline-secondary" onClick={() => void logout(me.authMode === 'access')}>{t('nav.logout')}</Button>
        </Container>
      </Navbar>
      <main className="app-main">{children}</main>
      <footer className="sg-footer">
        <div className="sg-vine" />
        <AlpFrieze />
        <div className="sg-footer-motto">{t('deco.motto')}</div>
      </footer>
    </>
  );
}
