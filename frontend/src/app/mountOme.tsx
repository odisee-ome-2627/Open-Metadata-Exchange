import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setOldPagesApiUrl } from '@/api';
import { App } from './App';
import type { LayoutOptions } from './layout/AppLayout';

interface CommonOptions {
  // The path the app lives under, such as /imls on a node or the page of the CMS.
  basePath?: string;
  // Where the API of the node is, relative or absolute
  apiUrl?: string;
  // For a CMS page whose CSP only allows <style> tags with this nonce
  nonce?: string;
}

export type MountOptions = CommonOptions &
  ({ embedded: true; cmsUrl?: undefined } | { embedded?: false; cmsUrl?: string });

// Throws instead of ignoring a value: the options may come from plain JavaScript on a CMS page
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
// there, but its styles go to <head> and the popups of the new pages to <body>.
export function mountOme(container: HTMLElement, options: MountOptions = {}): () => void {
  const { basePath = '/', apiUrl = '/', nonce } = options;
  // The router matches no route at all for a base path without its leading slash
  if (!basePath.startsWith('/')) throw new Error(`mountOme: basePath must start with /, got "${basePath}"`);
  if (!apiUrl.startsWith('/') && !isWebUrl(apiUrl)) {
    throw new Error(`mountOme: apiUrl must start with / or be a full http(s) URL, got "${apiUrl}"`);
  }
  const layout = layoutFrom(options);
  setOldPagesApiUrl(apiUrl);
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App basePath={basePath} apiUrl={apiUrl} layout={layout} nonce={nonce} />
    </StrictMode>,
  );
  return () => root.unmount();
}
