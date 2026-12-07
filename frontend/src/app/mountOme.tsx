import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export interface MountOptions {
  // The path the app lives under, such as /imls on a node or the page of the CMS.
  basePath?: string;
  // Where the API of the node is, relative or absolute. Only the new code uses it: the old
  // pages always call /api/ on the same host.
  apiUrl?: string;
}

// Starts the app inside the given element, so a CMS page can host it (#341). It renders only
// there, but its styles go to <head> and MUI popups to <body>. The old pages still change <body> for their side navigation,
// until the layout of #342 replaces it. Returns a function that stops the app again.
export function mountOme(container: HTMLElement, { basePath = '/', apiUrl = '/' }: MountOptions = {}): () => void {
  // The router matches no route at all for a base path without its leading slash
  if (!basePath.startsWith('/')) throw new Error(`mountOme: basePath must start with /, got "${basePath}"`);
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App basePath={basePath} apiUrl={apiUrl} />
    </StrictMode>,
  );
  return () => root.unmount();
}
