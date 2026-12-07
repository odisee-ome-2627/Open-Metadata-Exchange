// Also starts in containers that appear later: a CMS like DSpace changes pages without a reload
const SELECTOR = '[data-ome]';
const NODE_URL = `${new URL(import.meta.url).origin}/`;

const running = new Map<HTMLElement, () => void>();

function optionsOf(container: HTMLElement) {
  const { basePath, apiUrl = NODE_URL, nonce } = container.dataset;
  if (!basePath) throw new Error('OME: the container needs data-base-path, the path of its page');
  return { embedded: true as const, basePath, apiUrl, nonce };
}

async function startOmeIn(container: HTMLElement): Promise<void> {
  running.set(container, () => {});
  try {
    const { mountOme } = await import('@/app');
    if (!container.isConnected) return;
    running.set(container, mountOme(container, optionsOf(container)));
  } catch (error) {
    console.error(error);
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
