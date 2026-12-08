import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { OldRouteRedirect } from './OldRouteRedirect';

function WhereAmI() {
  const { pathname, search, hash } = useLocation();
  return <p>{`${pathname}${search}${hash}`}</p>;
}

describe('OldRouteRedirect', () => {
  test('moves an old link to its new route and keeps the query and the hash', async () => {
    const router = createMemoryRouter(
      [
        { path: 'imls/*', element: <OldRouteRedirect /> },
        { path: 'channels', element: <WhereAmI /> },
      ],
      { initialEntries: ['/imls/browse/?f.search=biology#meta'] },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByText('/channels?f.search=biology#meta')).toBeTruthy();
  });
});
