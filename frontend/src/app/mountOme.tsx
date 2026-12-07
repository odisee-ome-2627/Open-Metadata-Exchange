import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export interface MountOptions {
  // The path the app lives under, such as /imls on a node or the page of the CMS.
  basePath?: string;
  // Where the API of the node is, relative or absolute. Only the new code uses it: the old
  // pages always call /api/ on the same host.
  apiUrl?: string;
  // Inside a CMS page: no header and footer of its own, the CMS has them
  embedded?: boolean;
  // The site of the library that runs the node, linked from the footer
  cmsUrl?: string;
}

// Starts the app inside the given element, so a CMS page can host it (#341). It renders only
// there, but its styles go to <head> and MUI popups to <body>. Returns a function that stops
// the app again.
export function mountOme(
  container: HTMLElement,
  { basePath = '/', apiUrl = '/', embedded = false, cmsUrl }: MountOptions = {},
): () => void {
  // The router matches no route at all for a base path without its leading slash
  if (!basePath.startsWith('/')) throw new Error(`mountOme: basePath must start with /, got "${basePath}"`);
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App basePath={basePath} apiUrl={apiUrl} embedded={embedded} cmsUrl={cmsUrl} />
    </StrictMode>,
  );
  return () => root.unmount();
}
