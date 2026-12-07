import { expect, type Page } from '@playwright/test';

// Waits until the old pages have rendered, then checks they did not answer with their
// "Page not found". Right after a redirect they are still loading, and the check would pass.
// The error screen also counts as rendered: only a real page throws on the empty API answers
// of these tests (Explore, the library page), their "Page not found" never does.
export async function expectNoPageNotFound(page: Page) {
  // .ome-legacy is the root of the old pages, the tabs of the layout show before them
  await expect(page.locator('.ome-legacy').or(page.getByRole('alert')).first()).toBeVisible();
  await expect(page.getByText('Page not found')).toHaveCount(0);
}
