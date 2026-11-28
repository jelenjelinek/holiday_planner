import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { SubmitTransition } from './sgraffito/SubmitTransition';

const StartFade = createContext<(label?: string) => void>(() => {});

/**
 * After a registration is submitted, or when someone leaves with Exit: Design's SubmitTransition fades the page into
 * the night and goes to the house (the crossroads) at full darkness; no fade-in (phases="out"), the house is there. It lives above the routes so it
 * outlasts the page it started on, which is gone once the house is shown. The label is for screen readers.
 */
export function SubmitFadeProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [label, setLabel] = useState<string | null>(null);
  return (
    <StartFade.Provider value={(text) => setLabel(text ?? t('q.submittedButton'))}>
      {children}
      {label != null && <SubmitTransition mark={false} phases="out" label={label} onMidpoint={() => navigate('/')} onDone={() => setLabel(null)} />}
    </StartFade.Provider>
  );
}

/** Starts the fade to the house (default label: the registration was submitted). */
export const useSubmitFade = () => useContext(StartFade);
