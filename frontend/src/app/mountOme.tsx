import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export interface MountOptions {
  // The path the app lives under, such as /imls on a node or the page of the CMS.
  basePath?: string;
  // Where the API of the node is, relative or absolute.
  apiUrl?: string;
}

// Starts the app inside the given element. It never touches anything outside it, so a CMS page
// can host it (#341). Returns a function that stops it again.
export function mountOme(container: HTMLElement, { basePath = '/', apiUrl = '/' }: MountOptions = {}): () => void {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App basePath={basePath} apiUrl={apiUrl} />
    </StrictMode>,
  );
  return () => root.unmount();
}
