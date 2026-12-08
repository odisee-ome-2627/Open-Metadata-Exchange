import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { ApiError } from '@/api';
import type * as ChannelModule from '@/entities/channel';
import { useChannels } from '@/entities/channel';
import { oapen, openstax } from '@/entities/channel/model/fixtures';
import { AppWrapper } from '@/shared/testing/AppWrapper';
import { LibraryPage } from './LibraryPage';

vi.mock('@/entities/channel', async (importOriginal) => ({
  ...(await importOriginal<typeof ChannelModule>()),
  useChannels: vi.fn(),
}));

const loaded = { isPending: false, isError: false, refetch: vi.fn() };

function answering(query: Partial<ReturnType<typeof useChannels>>) {
  vi.mocked(useChannels).mockReturnValue({ ...loaded, ...query } as ReturnType<typeof useChannels>);
}

function renderLibrary(url: string) {
  const router = createMemoryRouter([{ path: '/libraries/:name', element: <LibraryPage /> }], {
    initialEntries: [url],
  });
  render(<RouterProvider router={router} />, { wrapper: AppWrapper });
  return router;
}

describe('LibraryPage', () => {
  test('names the library in the h1 and lists its channels with Subscribe', () => {
    answering({ data: [openstax, oapen] });
    renderLibrary('/libraries/OAPEN');

    expect(screen.getByRole('heading', { level: 1, name: 'OAPEN' })).toBeTruthy();
    expect(screen.getByText('Library')).toBeTruthy();
    const channels = within(screen.getByRole('region', { name: 'Channels of this library' }));
    expect(channels.getAllByRole('article')).toHaveLength(1);
    expect(channels.getByRole('heading', { level: 3, name: 'OAPEN Library' })).toBeTruthy();
    expect(channels.getByRole('button', { name: 'Subscribe to OAPEN Library' })).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' }))
        .getByRole('link', { name: 'Explore' })
        .getAttribute('href'),
    ).toBe('/explore');
  });

  test('moves an old link with a channel to the page of its library', () => {
    answering({ data: [openstax, oapen] });
    const router = renderLibrary('/libraries/ome.oapen_books');
    expect(router.state.location.pathname).toBe('/libraries/OAPEN');
  });

  test('a library without channels here says so and leads to Explore', () => {
    answering({ data: [openstax] });
    renderLibrary('/libraries/Nobody');
    expect(screen.getByRole('heading', { level: 1, name: 'This library is not on this node' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore every channel' }).getAttribute('href')).toBe('/explore');
  });

  test('keeps an h1 while it loads', () => {
    answering({ isPending: true });
    renderLibrary('/libraries/OAPEN');
    expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeTruthy();
  });

  test('a node that fails says why and can try again', async () => {
    const refetch = vi.fn();
    answering({ isError: true, error: new ApiError('offline', { kind: 'network' }), refetch });
    renderLibrary('/libraries/OAPEN');
    expect(screen.getByRole('heading', { level: 1, name: 'The library could not be loaded' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });
});
