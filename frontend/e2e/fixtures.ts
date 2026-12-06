import {
  test as base, expect, type Page, type TestInfo,
} from '@playwright/test';
import path from 'node:path';

// Set E2E_API_URL to record: the API answers of a running node are saved per test and per
// project. Without it, every test plays its saved answers back and needs no node at all.
const RECORD = Boolean(process.env.E2E_API_URL);

function harFile(testInfo: TestInfo): string {
  const name = testInfo.titlePath.slice(1).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return path.join(__dirname, 'har', testInfo.project.name, `${name}.har`);
}

function isLocal(url: URL): boolean {
  return url.hostname === 'localhost';
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    // Images, fonts and scripts of other sites never load, so a test does not depend on them.
    await page.route((url) => !isLocal(url), (route) => route.abort());
    await page.routeFromHAR(harFile(testInfo), {
      url: '**/api/**',
      update: RECORD,
      updateContent: 'embed',
      notFound: 'abort',
    });
    await use(page);
  },
});

export async function attachScreenshot(page: Page, testInfo: TestInfo): Promise<void> {
  await testInfo.attach(`${testInfo.project.name} screenshot`, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}

export { expect };
