import { describe, expect, it } from 'vitest';
import appShell from '../src/components/AppShell.tsx?raw';
import managerLayout from '../src/pages/manager/ManagerLayout.tsx?raw';
import myTrip from '../src/pages/MyTrip.tsx?raw';
import questionnaire from '../src/pages/Questionnaire.tsx?raw';

// The tests type-check without JSX (tsconfig.worker.json), so the wiring is checked in the source.
describe('the organisers\' Exit', () => {
  it('goes to the house like the brand in the top bar: a plain link to "/", no dark fade', () => {
    expect(appShell).toMatch(/<Navbar\.Brand as=\{Link\} to="\/"/);
    expect(managerLayout).toContain('<Link to="/" className="btn btn-sm btn-secondary w-100">{t(\'m.nav.exit\')}</Link>');
    expect(managerLayout).not.toMatch(/useSubmitFade|exitFade/);
  });

  it('leaves the attendees\' Exits with their fade', () => {
    expect(questionnaire).toContain("startFade(t('m.exitFade'))");
    expect(myTrip).toContain("fade(t('m.exitFade'))");
  });
});
