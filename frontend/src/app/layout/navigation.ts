import { matchPath } from 'react-router';
import { routes } from '@/shared/config/routes';

export type TabKey = 'home' | 'explore' | 'myLibrary';

export const tabs: readonly { key: TabKey; label: string; to: string }[] = [
  { key: 'home', label: 'Home', to: routes.home },
  { key: 'explore', label: 'Explore', to: routes.explore },
  { key: 'myLibrary', label: 'My Library', to: routes.myLibrary },
];

export interface PageInfo {
  title: string;
  // The tab the page belongs to, or null when it belongs to none
  tab: TabKey | null;
}

const pages: readonly (PageInfo & { pattern: string })[] = [
  { pattern: routes.home, title: 'Home', tab: 'home' },
  { pattern: routes.explore, title: 'Explore', tab: 'explore' },
  { pattern: routes.channels, title: 'Channels', tab: 'explore' },
  { pattern: routes.channelPage, title: 'Channel', tab: 'explore' },
  { pattern: routes.resource, title: 'Resource', tab: 'explore' },
  { pattern: routes.library, title: 'Library', tab: 'explore' },
  { pattern: routes.search, title: 'Search', tab: null },
  { pattern: `${routes.myLibrary}/*`, title: 'My Library', tab: 'myLibrary' },
  { pattern: routes.accessibility, title: 'Accessibility statement', tab: null },
];

const NOT_FOUND: PageInfo = { title: 'Page not found', tab: null };

// The title and the tab of the page at a path of the app.
export function pageFor(pathname: string): PageInfo {
  const page = pages.find(({ pattern }) => matchPath(pattern, pathname));
  return page ? { title: page.title, tab: page.tab } : NOT_FOUND;
}

// Unique per page, so a screen reader announces where a link led (WCAG 2.4.2).
export function documentTitle(pageTitle: string): string {
  return `${pageTitle} · OME`;
}
