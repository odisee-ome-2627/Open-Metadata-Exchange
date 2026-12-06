import {
  test as base, expect, type Page, type Request, type TestInfo,
} from '@playwright/test';
import path from 'node:path';

const RECORD = Boolean(process.env.E2E_API_URL);

function harFile(testInfo: TestInfo): string {
  const name = testInfo.titlePath.slice(1).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return path.join(__dirname, 'har', testInfo.project.name, `${name}.har`);
}

function isLocal(url: URL): boolean {
  return url.hostname === 'localhost';
}

const openApiRequests = new WeakMap<Page, Set<Request>>();

// Waiting for an idle network does not work: Explore and the channel page request a default
// thumbnail under /static/ that the build does not have, again after every error. So only /api/
// requests are tracked.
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

// A server error fails the test. A failed recording still writes its HAR file, so record again.
function collectServerErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 500) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  return errors;
}

// An API request with no recorded answer fails the test instead of leaving the page without
// data. Only works when routed before routeFromHAR: later routes go first, and its notFound
// 'fallback' passes the request on to this one. Channel logos and other images are not data.
async function collectUnrecordedRequests(page: Page): Promise<string[]> {
  const unrecorded: string[] = [];
  await page.route('**/api/**', (route) => {
    if (route.request().resourceType() !== 'image') unrecorded.push(route.request().url());
    return route.abort();
  });
  return unrecorded;
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await page.route((url) => !isLocal(url), (route) => route.abort());
    const unrecorded = RECORD ? [] : await collectUnrecordedRequests(page);
    await page.routeFromHAR(harFile(testInfo), {
      url: '**/api/**',
      update: RECORD,
      updateContent: 'embed',
      notFound: 'fallback',
    });
    const serverErrors = collectServerErrors(page);
    trackApiRequests(page);
    await use(page);
    // A request still open when the test ends is saved without an answer and would hang on playback.
    if (RECORD) await waitForApiAnswers(page);
    expect(serverErrors, 'API answers with a server error').toEqual([]);
    expect(unrecorded, 'API requests without a recorded answer').toEqual([]);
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
