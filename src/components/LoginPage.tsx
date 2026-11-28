import { useState } from 'react';
import { Alert, Button, Card, Form } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../api/client';
import { tripYear } from '../lib/tripYear';
import { Bird } from './sgraffito/Baroque';
import { DateLine, EngadinWindow, FacadeGable, Hexafoil, Plaque, WhirlRosette } from './sgraffito/Ornaments';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);

export function LoginPage() {
  const { t } = useTranslation();
  const failed = new URLSearchParams(location.search).has('login');
  const [email, setEmail] = useState('');
  const loginUrl = `${API_BASE}/auth/login?returnTo=${encodeURIComponent(location.pathname)}`;

  async function devLogin(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`${API_BASE}/auth/dev-login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-holiday-planner': '1' }, body: JSON.stringify({ email }) });
    location.reload();
  }

  // The sign-in card is the lit front door of Chasa Plan Grond, the house in Scuol, on a winter night.
  return (
    <div className="sg-night">
      <div className="sg-house">
        <FacadeGable />
        <div className="sg-wall">
          <EngadinWindow className="sg-window sg-window-left" />
          <EngadinWindow className="sg-window sg-window-right" />
          <Bird size={46} className="sg-wall-bird" />
          <Plaque sub={t('deco.greetingSub')}>{t('deco.greeting')}</Plaque>
          <DateLine text={t('deco.place')} />
          <div className="sg-cornice" />
          <div className="sg-door-row">
            <Hexafoil size={76} />
            <div className="sg-door">
              <Card className="text-center">
                <h1 className="h3">{t('login.title', { year: tripYear() })}</h1>
                <p>{t('login.lead')}</p>
                {failed && <Alert variant="danger">{t('login.failed')}</Alert>}
                <Button href={loginUrl} size="lg" className="w-100">{t('login.google')}</Button>
                <p className="small mt-3 mb-0">{t('login.onlyCompany')}</p>
                {isLocal && (
                  <Form onSubmit={devLogin} className="mt-4 pt-3 border-top text-start">
                    <Form.Label className="fw-semibold">{t('login.devTitle')}</Form.Label>
                    <Form.Control type="email" placeholder="name@maptiler.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <Form.Text>{t('login.devHint')}</Form.Text>
                    <Button type="submit" variant="outline-primary" className="w-100 mt-2">{t('login.devButton')}</Button>
                  </Form>
                )}
              </Card>
            </div>
            <WhirlRosette size={76} />
          </div>
          <div className="sg-threshold" />
        </div>
      </div>
      <div className="sg-snow" />
    </div>
  );
}
