import { expect, type Page } from '@playwright/test';

// Waits until the old pages have rendered something, then checks they did not answer with
// their "Page not found". Right after a redirect they are still loading, and the check would pass.
export async function expectNoPageNotFound(page: Page) {
  const rendered = page
    .getByRole('navigation', { name: 'Main' })
    .or(page.getByRole('alert'))
    .or(page.getByText('Page not found'));
  await expect(rendered.first()).toBeVisible();
  await expect(page.getByText('Page not found')).toHaveCount(0);
}
