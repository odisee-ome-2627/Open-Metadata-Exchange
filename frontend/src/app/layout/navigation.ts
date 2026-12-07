import { matchPath } from 'react-router';
import { routes } from '@/shared/config/routes';

export type TabKey = 'home' | 'explore' | 'myLibrary';

export const tabs: readonly { key: TabKey; label: string; to: string }[] = [
  { key: 'home', label: 'Home', to: routes.home },
  { key: 'explore', label: 'Explore', to: routes.explore },
  { key: 'myLibrary', label: 'My Library', to: routes.myLibrary },
];

export interface PageInfo {
  // The path of the page itself, without the sub-path a page like My Library adds
  path: string;
  title: string;
  // The tab the page belongs to, or null when it belongs to none
  tab: TabKey | null;
}

const pages: readonly { pattern: string; title: string; tab: TabKey | null }[] = [
  { pattern: routes.home, title: 'Home', tab: 'home' },
  { pattern: routes.explore, title: 'Explore', tab: 'explore' },
  { pattern: routes.channels, title: 'Channels', tab: 'explore' },
  { pattern: routes.channelPage, title: 'Channel', tab: 'explore' },
  { pattern: routes.resource, title: 'Resource', tab: 'explore' },
  { pattern: routes.library, title: 'Library', tab: 'explore' },
  { pattern: routes.search, title: 'Search', tab: null },
  { pattern: `${routes.myLibrary}/*`, title: 'My Library', tab: 'myLibrary' },
  { pattern: routes.accessibility, title: 'Accessibility statement', tab: null },
  { pattern: '/dev/components', title: 'Components', tab: null },
];

// The page at a path of the app: its own path, its title and its tab.
export function pageFor(pathname: string): PageInfo {
  for (const { pattern, title, tab } of pages) {
    const match = matchPath(pattern, pathname);
    if (match) return { path: match.pathnameBase, title, tab };
  }
  return { path: pathname, title: 'Page not found', tab: null };
}

// Unique per page, so a screen reader announces where a link led (WCAG 2.4.2).
export function documentTitle(pageTitle: string): string {
  return `${pageTitle} · OME`;
}
