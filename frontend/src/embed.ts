// Also starts in containers that appear later: a CMS like DSpace changes pages without a reload
const SELECTOR = '[data-ome]';
// ome.js sits in a folder of the node, such as /imls/
const NODE_URL = new URL('../', import.meta.url).href;

const running = new Map<HTMLElement, () => void>();

function optionsOf(container: HTMLElement) {
  const { basePath, apiUrl = NODE_URL, nonce } = container.dataset;
  if (!basePath) throw new Error('the container needs data-base-path, the path of its page');
  return { embedded: true as const, basePath, apiUrl, nonce };
}

// The person who set up the page sees why, not only the console
function showFailure(container: HTMLElement, error: unknown): void {
  console.error(error);
  const reason = error instanceof Error ? error.message : String(error);
  container.textContent = `OME could not start: ${reason}`;
}

async function startOmeIn(container: HTMLElement): Promise<void> {
  const pending = () => {};
  running.set(container, pending);
  try {
    const options = optionsOf(container);
    const { mountOme } = await import('@/app');
    if (!container.isConnected || running.get(container) !== pending) return;
    running.set(container, mountOme(container, options));
  } catch (error) {
    showFailure(container, error);
  }
}

function sync(): void {
  for (const [container, stop] of running) {
    if (container.isConnected) continue;
    running.delete(container);
    try {
      stop();
    } catch (error) {
      console.error(error);
    }
  }
  for (const container of document.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (!running.has(container)) void startOmeIn(container);
  }
}

sync();
new MutationObserver(sync).observe(document.documentElement, { childList: true, subtree: true });
