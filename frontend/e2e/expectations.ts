import { expect, type Page } from '@playwright/test';

// An error block counts as rendered: on the empty API answers of these tests some pages show their
// load error instead of content
export async function expectNoPageNotFound(page: Page) {
  await expect(page.locator('.ome-legacy').or(page.getByRole('alert')).first()).toBeVisible();
  await expect(page.getByText('Page not found')).toHaveCount(0);
}
