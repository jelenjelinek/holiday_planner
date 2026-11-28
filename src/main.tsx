import '@fontsource/ubuntu/latin-ext-400.css';
import '@fontsource/ubuntu/latin-ext-500.css';
import '@fontsource/open-sans/latin-ext-400.css';
import '@fontsource/open-sans/latin-ext-600.css';
import './theme/main.scss';
import './i18n';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from './api/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';

// App-wide reactions to API errors: an expired sign-in shows the login page; a closed registration refreshes the
// trip so the questionnaire locks itself.
const onApiError = (err: unknown) => {
  if (!(err instanceof ApiError)) return;
  if (err.status === 401) void queryClient.invalidateQueries({ queryKey: ['me'] });
  if (err.code === 'registration_closed') void queryClient.invalidateQueries({ queryKey: ['trip'] });
};
const queryClient: QueryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true } },
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
});
const basename = import.meta.env.BASE_URL.replace(/\/$/, ''); // "/holiday"

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
