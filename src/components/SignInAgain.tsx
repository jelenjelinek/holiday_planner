import { Button, Card, Container } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';

/**
 * Signed out behind Cloudflare Access (its session ended or was refused). The app's own login page is not used there:
 * reloading goes through Access, which shows its sign-in and comes back. Never reloads by itself, so a misconfigured
 * Access cannot loop.
 */
export function SignInAgain() {
  const { t } = useTranslation();
  return (
    <Container className="py-5" style={{ maxWidth: 520 }}>
      <Card body className="text-center">
        <h1 className="h4">{t('login.endedTitle')}</h1>
        <p>{t('login.endedLead')}</p>
        <Button size="lg" onClick={() => window.location.reload()}>{t('login.endedButton')}</Button>
      </Card>
    </Container>
  );
}
