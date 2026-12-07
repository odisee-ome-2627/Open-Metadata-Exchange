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

// A page can still start an API request after the last one was answered, so a recording waits
// until no new request came for this long.
const RECORDING_QUIET_MS = 1_000;

type ApiRequests = { open: Set<Request>; lastStartedAt: number };

const apiRequests = new WeakMap<Page, ApiRequests>();

// Waiting for an idle network does not work: Explore and the channel page request a default
// thumbnail under /static/ that the build does not have, again after every error. So only /api/
// requests are tracked.
function trackApiRequests(page: Page): void {
  const requests: ApiRequests = { open: new Set(), lastStartedAt: Date.now() };
  apiRequests.set(page, requests);
  page.on('request', (request) => {
    if (!new URL(request.url()).pathname.startsWith('/api/')) return;
    requests.open.add(request);
    requests.lastStartedAt = Date.now();
  });
  page.on('requestfinished', (request) => requests.open.delete(request));
  page.on('requestfailed', (request) => requests.open.delete(request));
}

async function waitForApiAnswers(page: Page): Promise<void> {
  await expect.poll(() => apiRequests.get(page)?.open.size).toBe(0);
}

async function waitForQuietApi(page: Page): Promise<void> {
  await expect.poll(() => {
    const requests = apiRequests.get(page);
    if (!requests || requests.open.size > 0) return false;
    return Date.now() - requests.lastStartedAt >= RECORDING_QUIET_MS;
  }).toBe(true);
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

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

export const test = base.extend<{ allowPageErrors: boolean; playRecordedApi: boolean }>({
  // For tests whose page throws: broken today, fed an empty API answer, or without its code.
  allowPageErrors: [false, { option: true }],
  // Off for tests that answer the API themselves and need no recording.
  playRecordedApi: [true, { option: true }],
  page: async ({ page, allowPageErrors, playRecordedApi }, use, testInfo) => {
    await page.route((url) => !isLocal(url), (route) => route.abort());
    const pageErrors = collectPageErrors(page);
    const unrecorded = RECORD ? [] : await collectUnrecordedRequests(page);
    if (playRecordedApi) {
      await page.routeFromHAR(harFile(testInfo), {
        url: '**/api/**',
        update: RECORD,
        updateContent: 'embed',
        notFound: 'fallback',
      });
    }
    const serverErrors = collectServerErrors(page);
    trackApiRequests(page);
    await use(page);
    // A request still open when the test ends is saved without an answer and would hang on
    // playback, and a request the page has not started yet is missing from the recording.
    if (RECORD) await waitForQuietApi(page);
    expect(serverErrors, 'API answers with a server error').toEqual([]);
    expect(unrecorded, 'API requests without a recorded answer').toEqual([]);
    if (!allowPageErrors) expect(pageErrors, 'Uncaught errors in the page').toEqual([]);
  },
});

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const width = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    window: window.innerWidth,
  }));
  expect(width.page, 'Page wider than the window').toBeLessThanOrEqual(width.window);
}

// Every page must fit the window, on a desktop and on a phone. allowSidewaysScroll is only for a
// page that does not fit today and is rebuilt later.
export async function attachScreenshot(
  page: Page,
  testInfo: TestInfo,
  { allowSidewaysScroll = false }: { allowSidewaysScroll?: boolean } = {},
): Promise<void> {
  await waitForApiAnswers(page);
  if (!allowSidewaysScroll) await expectNoHorizontalScroll(page);
  await testInfo.attach(`${testInfo.project.name} screenshot`, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}

export { expect };
