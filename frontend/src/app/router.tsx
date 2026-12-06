import { createBrowserRouter, type RouteObject } from 'react-router';
import { LegacyPages } from './LegacyPages';
import { OldRouteRedirect } from './OldRouteRedirect';

const OLD_ROUTES = ['imls/*', 'explore-oer-exchange/*', 'browse/*', 'asset/*', 'microsite/*', 'site-collections/*'];

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        lazy: async () => ({ Component: (await import('@/pages/ComponentGallery')).ComponentGallery }),
      },
    ]
  : [];

export const appRoutes: RouteObject[] = [
  ...OLD_ROUTES.map((path) => ({ path, element: <OldRouteRedirect /> })),
  ...devRoutes,
  { path: '*', element: <LegacyPages /> },
];

export function createAppRouter(basename: string) {
  return createBrowserRouter(appRoutes, { basename });
}
