import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { ApiError } from '@/api';
import type * as ChannelModule from '@/entities/channel';
import { useChannels, type Channel } from '@/entities/channel';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { ExplorePage } from './ExplorePage';

vi.mock('@/entities/channel', async (importOriginal) => ({
  ...(await importOriginal<typeof ChannelModule>()),
  useChannels: vi.fn(),
}));

type ChannelsQuery = ReturnType<typeof useChannels>;

const openstax: Channel = {
  name: 'OpenStax',
  slug: 'ome.openstax',
  educationLevels: [],
  logo: 'https://node.example/api/imls/demo/openstax.svg',
  numCollections: 2,
  lastModified: '2026-12-01T10:00:00Z',
};
const oapen: Channel = { ...openstax, name: 'OAPEN Library', slug: 'ome.oapen_books', logo: null, numCollections: 0 };

function answering(query: Partial<ChannelsQuery>) {
  vi.mocked(useChannels).mockReturnValue({
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...query,
  } as ChannelsQuery);
}

function renderExplore() {
  const router = createMemoryRouter(
    [
      { path: '/explore', element: <ExplorePage /> },
      { path: '*', element: <p>Went elsewhere</p> },
    ],
    { initialEntries: ['/explore'] },
  );
  render(<RouterProvider router={router} />, { wrapper: ThemeWrapper });
  return router;
}

describe('ExplorePage', () => {
  test('lists every channel as one link named by its title, with its counter', () => {
    answering({ data: [openstax, oapen] });
    renderExplore();

    expect(screen.getByRole('heading', { level: 1, name: 'Explore channels' })).toBeTruthy();
    expect(screen.getByText('2 channels')).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'OpenStax' }).getAttribute('href')).toBe(
      '/collection-details/ome.openstax/0/resources',
    );
    expect(screen.getByText('2 resources')).toBeTruthy();
    expect(screen.getByText('No resources yet')).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  test('shows the initials of a channel without a logo, hidden from screen readers', () => {
    answering({ data: [oapen] });
    renderExplore();

    const tileText = screen.getByText('OB');
    expect(tileText.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  test('says when it is loading', () => {
    answering({ isPending: true });
    renderExplore();
    expect(screen.getByRole('status').textContent).toContain('Loading channels');
  });

  test('says when there is no channel', () => {
    answering({ data: [] });
    renderExplore();
    expect(screen.getByText('No channels yet')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  test('says when the channels could not be loaded and why, with a retry', async () => {
    const refetch = vi.fn();
    answering({ isError: true, error: new ApiError('offline', { kind: 'network' }), refetch });
    renderExplore();

    expect(screen.getByRole('alert').textContent).toContain('The channels could not be loaded');
    expect(screen.getByRole('alert').textContent).toContain('Check your connection');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  test('keeps the list when a refresh fails, and offers a retry', () => {
    answering({
      data: [openstax],
      isError: true,
      error: new ApiError('500', { kind: 'http', status: 500, body: null }),
    });
    renderExplore();

    expect(screen.getByRole('alert').textContent).toContain('The list could not be refreshed');
    expect(screen.getByRole('alert').textContent).toContain('The node had a problem');
    expect(screen.getByRole('link', { name: 'OpenStax' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  test('the search opens Search with the query', async () => {
    answering({ data: [openstax] });
    const router = renderExplore();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search resources on OME' }), 'biology');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(router.state.location.pathname + router.state.location.search).toBe('/search?f.search=biology');
  });
});
