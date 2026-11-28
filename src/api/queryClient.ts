import { MutationCache, QueryCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError } from './apiError';

/**
 * The app's query client, with app-wide reactions to API errors:
 * - a 401 from any request means the sign-in expired, so `['me']` is fetched again and `App` shows the login page;
 *   a 401 from `['me']` itself is that answer already, so it must not trigger another fetch (that loops forever);
 * - a closed registration refreshes the trip so the questionnaire locks itself.
 */
export function createQueryClient(): QueryClient {
  const onApiError = (err: unknown, failedKey?: QueryKey) => {
    if (!(err instanceof ApiError)) return;
    if (err.status === 401 && failedKey?.[0] !== 'me') void client.invalidateQueries({ queryKey: ['me'] });
    if (err.code === 'registration_closed') void client.invalidateQueries({ queryKey: ['trip'] });
  };
  const client: QueryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true } },
    queryCache: new QueryCache({ onError: (err, query) => onApiError(err, query.queryKey) }),
    mutationCache: new MutationCache({ onError: (err) => onApiError(err) }),
  });
  return client;
}
