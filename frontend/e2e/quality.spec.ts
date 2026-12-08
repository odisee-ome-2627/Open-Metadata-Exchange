import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, expectNoHorizontalScroll, test } from './fixtures';

const WIDTHS = [320, 768, 1024];
interface PageToCheck {
  path: string;
  legacy?: true;
}

const PAGES: PageToCheck[] = [
  { path: '/', legacy: true },
  { path: '/explore', legacy: true },
  { path: '/search', legacy: true },
  { path: '/collection-details/ome.openstax/1/resources', legacy: true },
  { path: '/channels/ome.openstax/resources/1', legacy: true },
  { path: '/libraries/odisee', legacy: true },
  { path: '/my-library', legacy: true },
  { path: '/accessibility' },
];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function hideLegacyPages(page: Page): Promise<void> {
  await page.addStyleTag({ content: '.ome-legacy { display: none !important; }' });
}

async function expectNoAxeViolations(page: Page, { legacy }: Pick<PageToCheck, 'legacy'> = {}): Promise<void> {
  const axe = new AxeBuilder({ page }).withTags(AXE_TAGS);
  if (legacy) axe.disableRules(['page-has-heading-one']);
  const { violations } = await axe.analyze();
  const summary = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
  expect(summary, 'axe violations').toEqual([]);
}

test.use({ playRecordedApi: false });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', () => {});
});

for (const width of WIDTHS) {
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const { path, legacy } of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole('main')).toBeVisible();
        if (legacy) {
          await expect(page.locator('.ome-legacy')).toBeAttached();
          await expect(page.getByRole('heading', { name: 'This page could not be shown' })).toHaveCount(0);
          await hideLegacyPages(page);
        } else {
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
        await expectNoHorizontalScroll(page);
        await expectNoAxeViolations(page, { legacy });
      });
    }

    test('the error screen', async ({ page }) => {
      await page.route('**/assets/Accessibility-*.js', (route) => route.abort());
      await page.goto('/accessibility');
      await expect(page.getByRole('heading', { level: 1, name: 'This page could not be shown' })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectNoAxeViolations(page);
    });
  });
}
