import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { AppLayout, type LayoutOptions } from './AppLayout';

function Page({ heading }: { heading?: string }) {
  return (
    <>
      {heading && <h1>{heading}</h1>}
      <Link to="/explore">To Explore</Link>
      <Link to="/search">To Search</Link>
    </>
  );
}

function renderLayout(options: LayoutOptions, path = '/') {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout {...options} />,
        children: [
          { path: '/', element: <Page heading="Home page" /> },
          { path: '/explore', element: <Page heading="Explore page" /> },
          { path: '/search', element: <Page /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />, { wrapper: ThemeWrapper });
  return router;
}

async function nextFrame() {
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
}

describe('AppLayout', () => {
  test('on its own it shows a header, the tabs, main and a footer', () => {
    renderLayout({ embedded: false, cmsUrl: 'https://library.example' });
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('contentinfo').textContent).toContain(`OME ${__OME_VERSION__}`);
    expect(screen.getByRole('link', { name: 'Accessibility statement' }).getAttribute('href')).toBe('/accessibility');
    expect(screen.getByRole('link', { name: 'Back to the library website' }).getAttribute('href')).toBe(
      'https://library.example',
    );
  });

  test('inside a CMS page it shows no header and no footer of its own', () => {
    renderLayout({ embedded: true });
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });

  test('marks the tab of the page and names the page in the title', async () => {
    renderLayout({ embedded: true }, '/explore');
    expect(screen.getByRole('link', { name: 'Explore' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
    expect(document.title).toBe('Explore · OME');
  });

  test('the skip link is the first stop and moves focus to main', async () => {
    const user = userEvent.setup();
    renderLayout({ embedded: false });
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(document.activeElement).toBe(skip);
    await user.click(skip);
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  test('after a link, focus moves to the h1 of the new page, or to main without one', async () => {
    const user = userEvent.setup();
    renderLayout({ embedded: true });
    expect(document.activeElement).toBe(document.body);

    await user.click(screen.getByRole('link', { name: 'To Explore' }));
    await nextFrame();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Explore page' }));

    await user.click(screen.getByRole('link', { name: 'To Search' }));
    await nextFrame();
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });
});
