import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { SubmitTransition } from './sgraffito/SubmitTransition';

const StartFade = createContext<() => void>(() => {});

/**
 * After a registration is submitted: Design's SubmitTransition fades the page to the night, goes to the house (the
 * crossroads) at full darkness, then fades in. It lives above the routes so it outlasts the questionnaire, which is
 * gone once the house is shown.
 */
export function SubmitFadeProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [on, setOn] = useState(false);
  return (
    <StartFade.Provider value={() => setOn(true)}>
      {children}
      {on && <SubmitTransition mark={false} label={t('q.submittedButton')} onMidpoint={() => navigate('/')} onDone={() => setOn(false)} />}
    </StartFade.Provider>
  );
}

/** Starts the fade from the questionnaire to the house. */
export const useSubmitFade = () => useContext(StartFade);
