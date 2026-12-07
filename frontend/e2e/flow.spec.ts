import type { Page } from '@playwright/test';
import { attachScreenshot, expect, test } from './fixtures';
import { expectNoPageNotFound } from './expectations';

// Ids from the cards of seed_cards.py.
const OPENSTAX_CHANNEL = '/collection-details/ome.openstax/1/resources';
const BIOLOGY_RESOURCE = '/channels/ome.openstax/resources/1';

// FastAPI's own example of a successful save (SaveResponse in server/schemas.py).
const SAVED = {
  status: 'saved',
  cms_id: '6bb452d9-d7e5-4f34-a534-630dbb6d4d31',
  cms_url: 'https://repo.example.org/items/6bb452d9-d7e5-4f34-a534-630dbb6d4d31',
};

async function saveAnswering(page: Page, channel: string): Promise<() => unknown> {
  let body: unknown;
  await page.route(`**/api/channel/${channel}/save`, async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: SAVED });
  });
  return () => body;
}

test.describe('Navigation', () => {
  test('the menu leads to Home, Explore and My Library', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Main' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    await expect(menu.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore');
    await expect(menu.getByRole('link', { name: 'My Library' })).toHaveAttribute('href', '/my-library');
  });
});

test.describe('Home', () => {
  test('shows the newest cards', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'OME' })).toBeVisible();
    const cards = page.getByRole('main').getByRole('link').filter({ has: page.getByRole('heading', { level: 3 }) });
    await expect(cards).toHaveCount(3);
    await attachScreenshot(page, testInfo);
  });

  test('a card opens its channel page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Accessible web design/ }).click();
    await expect(page).toHaveURL('/collection-details/ome.odisee/2/resources');
  });

  test.describe(() => {
    // It lands on Search, which throws (see Search below).
    test.use({ allowPageErrors: true });

    test('the search opens Search with the query', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('textbox', { name: 'Search collections' }).fill('biology');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page).toHaveURL(/\/search\?f\.search=biology$/);
    });
  });

  test('View all opens Explore', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'View all the collections in OME' }).click();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test('the links of Learn About lead to the same pages', async ({ page }) => {
    await page.goto('/');
    const links = {
      'Manage shared OER': '/my-library/shared-collections',
      'Search for OER': '/search',
      'Discover OER collections': '/channels',
    };
    await Promise.all(Object.entries(links).map(
      ([name, href]) => expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('href', href),
    ));
  });
});

test.describe('Explore', () => {
  test('lists every channel of the node', async ({ page }, testInfo) => {
    await page.goto('/explore');
    await expect(page.getByRole('heading', { level: 1, name: 'Explore channels' })).toBeVisible();
    await expect(page.getByText('4 channels')).toBeVisible();
    const channels = page.getByRole('main').getByRole('listitem');
    await expect(channels).toHaveCount(4);
    await expect(channels.getByRole('link')).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'Metadata from OpenStax open textbooks' })).toHaveAttribute(
      'href',
      '/collection-details/ome.openstax/0/resources',
    );
    await expect(page.getByText('No resources yet')).toBeVisible();
    // The recording answers the Odisee logo with a 404, so its card shows the initials
    const odisee = channels.filter({ hasText: 'Metadata from a DSpace repository' });
    await expect(odisee.getByText('OD', { exact: true })).toBeVisible();
    await attachScreenshot(page, testInfo);
  });

  test.describe(() => {
    test.use({ allowPageErrors: true });

    test('the search opens Search with the query', async ({ page }) => {
      await page.goto('/explore');
      await page.getByRole('searchbox', { name: 'Search resources on OME' }).fill('biology');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page).toHaveURL(/\/search\?f\.search=biology$/);
    });
  });
});

test.describe('Old Browse URLs', () => {
  test('/channels opens Explore', async ({ page }) => {
    await page.goto('/channels');
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Explore channels' })).toBeVisible();
  });

  test.describe(() => {
    // It lands on Search, which throws (see Search below).
    test.use({ allowPageErrors: true });

    test('/channels with a query opens Search', async ({ page }) => {
      await page.goto('/channels?f.search=biology');
      await expect(page).toHaveURL(/\/search\?f\.search=biology$/);
    });
  });
});

test.describe('Channel', () => {
  test('lists the resources of the channel', async ({ page }, testInfo) => {
    await page.goto(OPENSTAX_CHANNEL);
    await expect(page.getByRole('link', { name: 'Biology 2e', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Introductory Statistics 2e', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subscribe' })).toBeVisible();
    await attachScreenshot(page, testInfo);
  });

  test('a resource opens its resource page', async ({ page }) => {
    await page.goto(OPENSTAX_CHANNEL);
    await page.getByRole('link', { name: 'Biology 2e', exact: true }).first().click();
    await expect(page).toHaveURL(BIOLOGY_RESOURCE);
  });

  test('Save sends the card to the save route and shows it is saved', async ({ page }) => {
    const savedBody = await saveAnswering(page, 'ome.openstax');
    await page.goto(OPENSTAX_CHANNEL);
    await page.getByRole('button', { name: /^Save to my library/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toHaveText('Saved to your library.');
    expect(savedBody()).toEqual({ id: 1 });
  });

  test('the search asks the channel for the query', async ({ page }) => {
    await page.goto(OPENSTAX_CHANNEL);
    await page.getByRole('searchbox', { name: 'Search Individual Learning Materials' }).fill('biology');
    const search = page.waitForRequest((request) => /\/collections\/ome\.openstax\/1\/resources\?.*biology/.test(request.url()));
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await search;
  });

  test('Back to Explore opens Explore', async ({ page }) => {
    await page.goto(OPENSTAX_CHANNEL);
    await page.getByRole('button', { name: 'Back to Explore' }).click();
    await expect(page).toHaveURL(/\/explore$/);
  });
});

test.describe('Resource', () => {
  test('shows the resource', async ({ page }, testInfo) => {
    await page.goto(BIOLOGY_RESOURCE);
    await expect(page.getByRole('heading', { level: 4, name: 'Biology 2e' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View Resource' })).toBeVisible();
    await attachScreenshot(page, testInfo);
  });
});

test.describe('Search', () => {
  test.use({ allowPageErrors: true });
  test('opens from a URL and searches for its query', async ({ page }, testInfo) => {
    const search = page.waitForRequest((request) => request.url().includes('/api/imls/v2/resources/?f.search=biology'));
    await page.goto('/search?f.search=biology');
    await search;
    await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
    await attachScreenshot(page, testInfo, { allowSidewaysScroll: testInfo.project.name === 'phone' });
  });
});

test.describe('My Library', () => {
  test.use({ allowPageErrors: true });
  test('opens on the shared content', async ({ page }, testInfo) => {
    await page.goto('/my-library/shared-collections');
    await expect(page.getByRole('heading', { level: 1, name: 'My Library' })).toBeVisible();
    await attachScreenshot(page, testInfo);
  });

  test('the tabs switch between subscribed and shared content', async ({ page }) => {
    await page.goto('/my-library/shared-collections');
    await page.getByRole('button', { name: 'Subscribed Content' }).click();
    await expect(page).toHaveURL('/my-library/subscribed-collections');
    await page.getByRole('button', { name: 'Shared Content' }).click();
    await expect(page).toHaveURL('/my-library/shared-collections');
  });
});

test.describe('Library page', () => {
  test.fixme('loads for a channel', async ({ page }) => {
    await page.goto('/libraries/ome.odisee');
  });
});

test.describe('Old links', () => {
  // Only the new URL is pinned: the API answers every call with an empty object.
  test.use({ allowPageErrors: true, playRecordedApi: false });

  const moves = {
    '/imls': '/',
    '/imls/explore-oer-exchange': '/explore',
    '/imls/browse': '/explore',
    '/imls/browse/?f.search=biology': '/search?f.search=biology',
    '/imls/collection-details/ome.openstax/1/resources': OPENSTAX_CHANNEL,
    '/imls/search?f.search=biology': '/search?f.search=biology',
    '/imls/asset/ome.openstax/materials/1': BIOLOGY_RESOURCE,
    '/imls/microsite/ome.odisee': '/libraries/ome.odisee',
    '/imls/site-collections/shared-collections': '/my-library/shared-collections',
  };

  Object.entries(moves).forEach(([oldPath, newPath]) => {
    test(`${oldPath} moves to ${newPath}`, async ({ page }) => {
      await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
      await page.goto(oldPath);
      // Pinned on the path and the query it carried: Home adds an empty f.search after it loads.
      const expected = new URL(newPath, page.url());
      await expect(page).toHaveURL((url) => url.pathname === expected.pathname
        && [...expected.searchParams].every(([key, value]) => url.searchParams.get(key) === value));
      await expectNoPageNotFound(page);
    });
  });

  test('a path that never existed shows Page not found', async ({ page }) => {
    await page.goto('/does-not-exist');
    await expect(page.getByText('Page not found')).toBeVisible();
  });
});

test.describe('Error screen', () => {
  test.use({ allowPageErrors: true, playRecordedApi: false });

  test('when the old pages cannot be loaded, it offers a retry and a way home', async ({ page }) => {
    await page.route('**/assets/LegacyApp-*.js', (route) => route.abort());
    await page.goto('/search');
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('could not be shown');
    await expect(alert.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(alert.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
  });
});

test.describe('Layout', () => {
  test.use({ allowPageErrors: true, playRecordedApi: false });

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
  });

  test('the skip link is the first stop and leads to the content', async ({ page }) => {
    await page.goto('/accessibility');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('after a link, the title names the page and focus is on its heading', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Home · OME');
    await expect(page.locator('.ome-legacy')).toBeVisible();
    await page.getByRole('contentinfo').getByRole('link', { name: 'Accessibility statement' }).click();
    await expect(page).toHaveTitle('Accessibility statement · OME');
    await expect(page.getByRole('heading', { level: 1, name: 'Accessibility statement' })).toBeFocused();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Explore' }).click();
    await expect(page).toHaveTitle('Explore · OME');
    await expect(page.getByRole('heading', { level: 1, name: 'Explore channels' })).toBeFocused();
    await expect(page.getByRole('link', { name: 'Explore' })).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('Styles of the old pages', () => {
  test.use({ allowPageErrors: true, playRecordedApi: false });

  test('stay inside their root and never reach the rest of the page', async ({ page }) => {
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
    await page.goto('/');
    await expect(page.locator('.ome-legacy')).toBeVisible();
    // Values the old styles would leak: 36px (h3 in SharedPreferences), 4px and 0px (reset.scss
    // on * and p), ABeeZee and --text-color (variables/global.scss)
    const outside = await page.evaluate(() => {
      const host = document.createElement('div');
      host.innerHTML = '<h3>Host heading</h3><p>Host text</p>';
      document.body.append(host);
      const [heading, text] = [host.querySelector('h3'), host.querySelector('p')].map((el) => getComputedStyle(el!));
      return {
        textColorVariable: getComputedStyle(document.documentElement).getPropertyValue('--text-color'),
        headingMarginTop: heading?.marginTop,
        textMarginTop: text?.marginTop,
        textFont: text?.fontFamily,
      };
    });
    expect(outside.textColorVariable).toBe('');
    expect(outside.headingMarginTop).not.toBe('36px');
    expect(outside.textMarginTop).not.toBe('4px');
    expect(outside.textMarginTop).not.toBe('0px');
    expect(outside.textFont).not.toContain('ABeeZee');
  });
});
