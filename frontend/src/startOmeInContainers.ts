const SELECTOR = '[data-ome]';

function optionsOf(container: HTMLElement, nodeUrl: string) {
  const { basePath, apiUrl = nodeUrl, nonce } = container.dataset;
  if (!basePath) throw new Error('the container needs data-base-path, the path of its page');
  return { embedded: true as const, basePath, apiUrl, nonce: nonce || undefined };
}

// The person who set up the page sees why, not only the console
function showFailure(container: HTMLElement, error: unknown): void {
  console.error(error);
  const reason = error instanceof Error ? error.message : String(error);
  container.textContent = `OME could not start: ${reason}`;
}

// One per start of an element: stop does nothing until OME runs. A failed run stays in the map, so
// the change that shows the failure does not start it again.
interface Run {
  stop: () => void;
}

async function startOmeIn(container: HTMLElement, nodeUrl: string, running: Map<HTMLElement, Run>): Promise<void> {
  const run: Run = { stop: () => {} };
  running.set(container, run);
  try {
    const options = optionsOf(container, nodeUrl);
    const { mountOme } = await import('@/app');
    // Removed, or put back and started again, while the import ran
    if (!container.isConnected || running.get(container) !== run) return;
    run.stop = mountOme(container, options);
  } catch (error) {
    showFailure(container, error);
  }
}

function stopOme(run: Run): void {
  try {
    run.stop();
  } catch (error) {
    console.error(error);
  }
}

export function startOmeInContainers(nodeUrl: string): () => void {
  const running = new Map<HTMLElement, Run>();
  function sync(): void {
    for (const [container, run] of running) {
      if (container.isConnected) continue;
      running.delete(container);
      stopOme(run);
    }
    for (const container of document.querySelectorAll<HTMLElement>(SELECTOR)) {
      if (!running.has(container)) void startOmeIn(container, nodeUrl, running);
    }
  }
  sync();
  // A CMS like DSpace changes pages without a reload
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    running.forEach(stopOme);
    running.clear();
  };
}
