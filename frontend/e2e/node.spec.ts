import { expectNoPageNotFound } from './expectations';
import { expect, test } from './fixtures';

// The app as a node serves it: under /imls, with index.html rewritten as Dockerfile-fe does.
// Only the routes are pinned: the API answers every call with an empty object.
test.use({ allowPageErrors: true, playRecordedApi: false });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
});

test('a deep link loads the pages and their styles', async ({ page }) => {
  const failedFiles: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().includes('/api/')) failedFiles.push(response.url());
  });
  await page.goto('/imls/channels/ome.openstax/resources/1');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  expect(failedFiles).toEqual([]);
});

test('the menu stays under /imls', async ({ page }) => {
  await page.goto('/imls');
  const menu = page.getByRole('navigation', { name: 'Main' });
  await expect(menu.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/imls');
  await expect(menu.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/imls/explore');
  await expect(menu.getByRole('link', { name: 'My Library' })).toHaveAttribute('href', '/imls/my-library');
});

test('the links of Learn about OME stay under /imls', async ({ page }) => {
  await page.goto('/imls');
  await page.getByRole('link', { name: 'Discover OER collections', exact: true }).click();
  await expect(page).toHaveURL('/imls/channels');
});

test('an old link moves to its new route under /imls', async ({ page }) => {
  await page.goto('/imls/explore-oer-exchange');
  await expect(page).toHaveURL('/imls/explore');
  await expectNoPageNotFound(page);
});

test('when the old pages cannot be loaded, the error screen links to Home under /imls', async ({ page }) => {
  await page.route('**/imls/assets/LegacyApp-*.js', (route) => route.abort());
  await page.goto('/imls/explore');
  await expect(page.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/imls');
});
