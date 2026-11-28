import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/api/apiError';
import { createQueryClient } from '../src/api/queryClient';

const settle = () => new Promise((r) => setTimeout(r, 50));

/** Watches `['me']` the way `useMe` does, with a server that answers from `signedIn()`. */
function watchMe(client: ReturnType<typeof createQueryClient>, signedIn: () => boolean) {
  let calls = 0;
  const observer = new QueryObserver(client, {
    queryKey: ['me'],
    queryFn: async () => {
      calls++;
      if (calls > 5) return { email: 'loop-stopper@example.com' }; // a loop fails the test instead of hanging it
      if (!signedIn()) throw new ApiError(401, 'unauthenticated');
      return { email: 'someone@example.com' };
    },
    retry: false,
  });
  const unsubscribe = observer.subscribe(() => {});
  return { observer, unsubscribe, calls: () => calls };
}

describe('the query client after a 401', () => {
  it('asks /me once for a signed-out visitor and ends in an error (the login page), not in a loop', async () => {
    const client = createQueryClient();
    const me = watchMe(client, () => false);
    await settle();
    expect(me.calls()).toBe(1);
    const result = me.observer.getCurrentResult();
    expect(result.isPending).toBe(false);
    expect((result.error as ApiError).status).toBe(401);
    me.unsubscribe();
  });

  it('asks /me again once when another request finds the sign-in expired', async () => {
    const client = createQueryClient();
    let signedIn = true;
    const me = watchMe(client, () => signedIn);
    await settle();
    expect(me.calls()).toBe(1);

    signedIn = false;
    await client.fetchQuery({ queryKey: ['trip'], queryFn: () => Promise.reject(new ApiError(401, 'unauthenticated')) }).catch(() => {});
    await settle();
    expect(me.calls()).toBe(2);
    expect((me.observer.getCurrentResult().error as ApiError).status).toBe(401);
    me.unsubscribe();
  });

  it('refreshes the trip when a write finds registration closed', async () => {
    const client = createQueryClient();
    let tripCalls = 0;
    const trip = new QueryObserver(client, { queryKey: ['trip'], queryFn: async () => ++tripCalls });
    const unsubscribe = trip.subscribe(() => {});
    await settle();
    await client.getMutationCache().build(client, { mutationFn: () => Promise.reject(new ApiError(403, 'registration_closed')) }).execute(undefined).catch(() => {});
    await settle();
    expect(tripCalls).toBe(2);
    unsubscribe();
  });
});
