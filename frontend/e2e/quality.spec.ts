import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, expectNoHorizontalScroll, test } from './fixtures';

const WIDTHS = [320, 768, 1024];
const PAGES = [
  '/',
  '/explore',
  '/search',
  '/collection-details/ome.openstax/1/resources',
  '/channels/ome.openstax/resources/1',
  '/libraries/odisee',
  '/my-library',
  '/accessibility',
];
const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// The legacy pages are not checked because each one is deleted when its page is rebuilt.
// Hidden, they add no width and axe skips them.
async function hideLegacyPages(page: Page): Promise<void> {
  await page.addStyleTag({ content: '.ome-legacy { display: none !important; }' });
}

async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
  const summary = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
  expect(summary, 'axe violations').toEqual([]);
}

test.use({ playRecordedApi: false });

test.beforeEach(async ({ page }) => {
  // Never answered, so the legacy pages stay hidden in their loading state and throw nothing
  await page.route('**/api/**', () => {});
});

for (const width of WIDTHS) {
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole('main')).toBeVisible();
        await hideLegacyPages(page);
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page);
      });
    }

    test('the error screen', async ({ page }) => {
      await page.route('**/assets/Accessibility-*.js', (route) => route.abort());
      await page.goto('/accessibility');
      await expect(page.getByRole('alert')).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectNoAxeViolations(page);
    });
  });
}
