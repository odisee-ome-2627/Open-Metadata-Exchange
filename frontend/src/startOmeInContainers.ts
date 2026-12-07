// Also starts in containers that appear later: a CMS like DSpace changes pages without a reload
const SELECTOR = '[data-ome]';

function optionsOf(container: HTMLElement, nodeUrl: string) {
  const { basePath, apiUrl = nodeUrl, nonce } = container.dataset;
  if (!basePath) throw new Error('the container needs data-base-path, the path of its page');
  return { embedded: true as const, basePath, apiUrl, nonce };
}

// The person who set up the page sees why, not only the console
function showFailure(container: HTMLElement, error: unknown): void {
  console.error(error);
  const reason = error instanceof Error ? error.message : String(error);
  container.textContent = `OME could not start: ${reason}`;
}

async function startOmeIn(
  container: HTMLElement,
  nodeUrl: string,
  running: Map<HTMLElement, () => void>,
): Promise<void> {
  const pending = () => {};
  running.set(container, pending);
  try {
    const options = optionsOf(container, nodeUrl);
    const { mountOme } = await import('@/app');
    if (!container.isConnected || running.get(container) !== pending) return;
    running.set(container, mountOme(container, options));
  } catch (error) {
    showFailure(container, error);
  }
}

function stopOme(stop: () => void): void {
  try {
    stop();
  } catch (error) {
    console.error(error);
  }
}

// Returns a function that stops watching and stops every OME it started
export function startOmeInContainers(nodeUrl: string): () => void {
  const running = new Map<HTMLElement, () => void>();
  function sync(): void {
    for (const [container, stop] of running) {
      if (container.isConnected) continue;
      running.delete(container);
      stopOme(stop);
    }
    for (const container of document.querySelectorAll<HTMLElement>(SELECTOR)) {
      if (!running.has(container)) void startOmeIn(container, nodeUrl, running);
    }
  }
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    running.forEach(stopOme);
    running.clear();
  };
}
