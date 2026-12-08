import type { Locator, Page } from '@playwright/test';

// Below a tablet the main navigation is a menu behind a button
export async function mainNavigation(page: Page): Promise<Locator> {
  const menuButton = page.getByRole('button', { name: 'Menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  return page.getByRole('navigation', { name: 'Main' });
}

export async function chooseOption(select: Locator, option: string): Promise<void> {
  await select.click();
  await select.page().getByRole('option', { name: option, exact: true }).click();
}
