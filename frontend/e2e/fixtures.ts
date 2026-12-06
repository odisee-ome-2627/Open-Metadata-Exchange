import {
  test as base, expect, type Page, type Request, type TestInfo,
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

const openApiRequests = new WeakMap<Page, Set<Request>>();

// Waiting for an idle network does not work: Explore and the channel page request their missing
// default thumbnail again after every error, without end.
function trackApiRequests(page: Page): void {
  const open = new Set<Request>();
  openApiRequests.set(page, open);
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) open.add(request);
  });
  page.on('requestfinished', (request) => open.delete(request));
  page.on('requestfailed', (request) => open.delete(request));
}

async function waitForApiAnswers(page: Page): Promise<void> {
  await expect.poll(() => openApiRequests.get(page)?.size).toBe(0);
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
    trackApiRequests(page);
    await use(page);
    // A request still open when the test ends is saved without an answer and would hang on playback.
    if (RECORD) await waitForApiAnswers(page);
  },
});

export async function attachScreenshot(page: Page, testInfo: TestInfo): Promise<void> {
  await waitForApiAnswers(page);
  await testInfo.attach(`${testInfo.project.name} screenshot`, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}

export { expect };
