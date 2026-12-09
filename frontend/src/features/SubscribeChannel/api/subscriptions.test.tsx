import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import type * as Api from '@/api';
import { ApiError } from '@/api';
import { useChannels } from '@/entities/channel';
import { oapen, openstax } from '@/entities/channel/model/fixtures';
import { useSubscribe, useSubscriptions } from './subscriptions';

const get = vi.fn();
const post = vi.fn();

vi.mock('@/api', async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  useApiClient: () => ({ get, post }),
}));

const clientInfo = { name: 'Odisee', slug: 'ome.odisee' };
const explore = (subscribed: boolean) => ({
  data: { clientInfo, sections: [{ type: 'Microsites', data: [{ ...openstax, subscribed }, oapen] }] },
});

function withCache() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function useSubscribeAndChannels() {
  return { subscribe: useSubscribe(openstax.slug), channels: useChannels() };
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

test('subscribing posts to the channel and marks it subscribed everywhere', async () => {
  get.mockResolvedValueOnce(explore(false)).mockResolvedValue(explore(true));
  post.mockResolvedValue({ data: { channel: openstax.slug, subscribed: true, since: '2026-12-09T21:00:00Z' } });
  const { result } = renderHook(useSubscribeAndChannels, { wrapper: withCache() });
  await waitFor(() => expect(result.current.channels.data).toBeDefined());

  act(() => result.current.subscribe.setSubscribed(true));

  await waitFor(() => expect(result.current.subscribe.state).toEqual({ kind: 'done', subscribed: true }));
  expect(post).toHaveBeenCalledWith('/api/imls/v2/collections/ome.openstax/0/subscribe');
  expect(result.current.channels.data?.map(({ slug, subscribed }) => [slug, subscribed])).toEqual([
    [openstax.slug, true],
    [oapen.slug, false],
  ]);
});

test('a failed unsubscribe says what failed and keeps the channel subscribed', async () => {
  get.mockResolvedValue(explore(true));
  post.mockRejectedValue(new ApiError('down', { kind: 'http', status: 500, body: null }));
  const { result } = renderHook(useSubscribeAndChannels, { wrapper: withCache() });
  await waitFor(() => expect(result.current.channels.data).toBeDefined());

  act(() => result.current.subscribe.setSubscribed(false));

  await waitFor(() =>
    expect(result.current.subscribe.state).toEqual({ kind: 'failed', message: 'Unsubscribing failed. Try again.' }),
  );
  expect(post).toHaveBeenCalledWith('/api/imls/v2/collections/ome.openstax/0/unsubscribe');
  expect(result.current.channels.data?.[0]?.subscribed).toBe(true);
});

test('the subscriptions are read page after page', async () => {
  const page = (slug: string, numPages: number) => ({
    data: {
      collections: {
        items: [{ micrositeSlug: slug, name: slug, updatedOn: '2026-12-09T21:00:00Z' }],
        pagination: { numPages },
      },
    },
  });
  get.mockResolvedValueOnce(page('ome.a', 2)).mockResolvedValueOnce(page('ome.b', 2));
  const { result } = renderHook(() => useSubscriptions(), { wrapper: withCache() });
  await waitFor(() => expect(result.current.data?.map(({ slug }) => slug)).toEqual(['ome.a', 'ome.b']));
  expect(get).toHaveBeenCalledTimes(2);
});
