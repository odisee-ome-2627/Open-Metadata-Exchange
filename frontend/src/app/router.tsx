import { createBrowserRouter, type RouteObject } from 'react-router';
import { LegacyPages } from './LegacyPages';

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        lazy: async () => ({ Component: (await import('@/pages/ComponentGallery')).ComponentGallery }),
      },
    ]
  : [];

export const appRoutes: RouteObject[] = [...devRoutes, { path: '*', element: <LegacyPages /> }];

export function createAppRouter(basename: string) {
  return createBrowserRouter(appRoutes, { basename });
}
