import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import type { LayoutOptions } from './layout/AppLayout';

interface CommonOptions {
  // The path the app lives under, such as /imls on a node or the page of the CMS.
  basePath?: string;
  // Where the API of the node is, relative or absolute. Only the new code uses it: the old
  // pages always call /api/ on the same host.
  apiUrl?: string;
}

// Like LayoutOptions, with embedded optional. Inside a CMS page there is no footer, so no cmsUrl.
export type MountOptions = CommonOptions &
  ({ embedded: true; cmsUrl?: undefined } | { embedded?: false; cmsUrl?: string });

// Throws on a value that would otherwise be ignored without a word: the options may come
// from plain JavaScript on a CMS page or from data attributes.
function layoutFrom(options: MountOptions): LayoutOptions {
  const embedded = options.embedded ?? false;
  if (typeof embedded !== 'boolean') throw new Error(`mountOme: embedded must be true or false, got "${embedded}"`);
  const cmsUrl = 'cmsUrl' in options ? options.cmsUrl : undefined;
  if (embedded) {
    if (cmsUrl !== undefined) {
      throw new Error('mountOme: cmsUrl has no use with embedded, a CMS page has no footer of OME');
    }
    return { embedded };
  }
  if (cmsUrl !== undefined && !isWebUrl(cmsUrl)) {
    throw new Error(`mountOme: cmsUrl must be a full http(s) URL, got "${cmsUrl}"`);
  }
  return { embedded, cmsUrl };
}

function isWebUrl(value: string): boolean {
  return URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);
}

// Starts the app inside the given element, so a CMS page can host it (#341). It renders only
// there, but its styles go to <head> and the popups of the new pages to <body>. Returns a function that stops
// the app again.
export function mountOme(container: HTMLElement, options: MountOptions = {}): () => void {
  const { basePath = '/', apiUrl = '/' } = options;
  // The router matches no route at all for a base path without its leading slash
  if (!basePath.startsWith('/')) throw new Error(`mountOme: basePath must start with /, got "${basePath}"`);
  const layout = layoutFrom(options);
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App basePath={basePath} apiUrl={apiUrl} layout={layout} />
    </StrictMode>,
  );
  return () => root.unmount();
}
