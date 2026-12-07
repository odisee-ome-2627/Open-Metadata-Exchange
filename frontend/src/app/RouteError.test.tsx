import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { AppLayout } from './layout/AppLayout';
import { pageRoutes } from './router';

function Broken(): never {
  throw new Error('render failed');
}

// The layout and the error screen of the real route table, around one page that throws.
function renderApp(path: string) {
  const routes = [
    {
      element: <AppLayout embedded />,
      children: [{ errorElement: pageRoutes[0]?.errorElement, children: [{ path: 'broken', Component: Broken }] }],
    },
  ];
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />, {
    wrapper: ThemeWrapper,
  });
}

describe('RouteError on the routes of the app', () => {
  test('a page that throws shows an error with a retry and a way home inside the layout, and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderApp('/broken');
    expect((await screen.findByRole('alert')).textContent).toContain('could not be shown');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to Home' }).getAttribute('href')).toBe('/');
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failed' }));
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});
