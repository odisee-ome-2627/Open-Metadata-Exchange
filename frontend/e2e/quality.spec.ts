import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { desktopRecording, expect, expectNoHorizontalScroll, test } from './fixtures';

const WIDTHS = [320, 768, 1024];
const LEGACY_PAGES = [
  '/',
  '/search',
  '/collection-details/ome.openstax/1/resources',
  '/channels/ome.openstax/resources/1',
  '/libraries/odisee',
  '/my-library',
] as const satisfies readonly `/${string}`[];
const EXPLORE_API = '**/api/imls/v2/explore-oer-exchange/';

interface RebuiltPage {
  name: string;
  path: string;
  prepare?: (page: Page) => Promise<unknown>;
  // Visible only once the state is rendered, so the checks never run on a half-built page
  ready: (page: Page) => Locator;
}

const REBUILT_PAGES: RebuiltPage[] = [
  {
    name: 'Explore with channels',
    path: '/explore',
    prepare: (page) =>
      page.routeFromHAR(desktopRecording('explore-lists-every-channel-of-the-node'), { url: EXPLORE_API }),
    ready: (page) => page.getByRole('main').getByRole('listitem').getByRole('link').first(),
  },
  { name: 'Explore while loading', path: '/explore', ready: (page) => page.getByRole('status') },
  {
    name: 'Explore without channels',
    path: '/explore',
    prepare: (page) => page.route(EXPLORE_API, (route) => route.fulfill({ json: { sections: [{ type: 'Microsites', name: 'By Channels', data: [] }] } })),
    ready: (page) => page.getByText('No channels yet'),
  },
  {
    name: 'Explore when the node fails',
    path: '/explore',
    // A 404, because the app retries a 5xx
    prepare: (page) => page.route(EXPLORE_API, (route) => route.fulfill({ status: 404, json: {} })),
    ready: (page) => page.getByRole('alert').filter({ hasText: 'The channels could not be loaded' }),
  },
  {
    name: 'Accessibility statement',
    path: '/accessibility',
    ready: (page) => page.getByRole('heading', { level: 1, name: 'Accessibility statement' }),
  },
  {
    name: 'the error screen',
    path: '/accessibility',
    prepare: (page) => page.route('**/assets/Accessibility-*.js', (route) => route.abort()),
    ready: (page) => page.getByRole('heading', { level: 1, name: 'This page could not be shown' }),
  },
];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function hideLegacyPages(page: Page): Promise<void> {
  await page.addStyleTag({ content: '.ome-legacy { display: none !important; }' });
}

async function expectNoAxeViolations(page: Page, { legacy = false } = {}): Promise<void> {
  const axe = new AxeBuilder({ page }).withTags(AXE_TAGS);
  // The h1 of a legacy page is hidden with the rest of it
  if (legacy) axe.disableRules(['page-has-heading-one']);
  const { violations } = await axe.analyze();
  const summary = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
  expect(summary, 'axe violations').toEqual([]);
}

test.use({ playRecordedApi: false });

test.beforeEach(async ({ page }) => {
  // Never answered: the old pages stay in their loading state and throw nothing, and 'Explore while
  // loading' depends on it. An prepare route goes first, because a later route wins.
  await page.route('**/api/**', () => {});
});

for (const width of WIDTHS) {
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of LEGACY_PAGES) {
      test(`the layout around ${path}`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole('main')).toBeVisible();
        // Without this, the error screen of a broken legacy page would pass as its layout
        await expect(page.locator('.ome-legacy')).toBeAttached();
        await expect(page.getByRole('heading', { name: 'This page could not be shown' })).toHaveCount(0);
        await hideLegacyPages(page);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page, { legacy: true });
      });
    }

    for (const { name, path, prepare, ready } of REBUILT_PAGES) {
      test(name, async ({ page }) => {
        await prepare?.(page);
        await page.goto(path);
        await expect(ready(page)).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
      });
    }
  });
}
