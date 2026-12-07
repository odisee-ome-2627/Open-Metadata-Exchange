import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { RouteError } from './RouteError';

function renderAt(path: string, Page: () => never) {
  const router = createMemoryRouter(
    [{ errorElement: <RouteError />, children: [{ path: 'broken', Component: Page }] }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

function Broken(): never {
  throw new Error('render failed');
}

describe('RouteError', () => {
  test('a page that throws shows an error with a retry and a way home, and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt('/broken', Broken);
    expect((await screen.findByRole('alert')).textContent).toContain('could not be shown');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to Home' }).getAttribute('href')).toBe('/');
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failed' }));
  });

  test('a path without a route says the page does not exist', async () => {
    renderAt('/nowhere', Broken);
    expect((await screen.findByRole('alert')).textContent).toContain('Page not found');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
