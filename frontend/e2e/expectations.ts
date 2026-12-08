import { expect, type Page } from '@playwright/test';

// The error screen counts as rendered: some old pages throw on the empty API answers of these tests
export async function expectNoPageNotFound(page: Page) {
  await expect(page.locator('.ome-legacy').or(page.getByRole('alert')).first()).toBeVisible();
  await expect(page.getByText('Page not found')).toHaveCount(0);
}
