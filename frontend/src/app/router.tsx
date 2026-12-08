import { createBrowserRouter, type RouteObject } from 'react-router';
import { oldRoutePaths } from '@/shared/config/routes';
import { LegacyPages } from './LegacyPages';
import { OldRouteRedirect } from './OldRouteRedirect';
import { RouteError } from './RouteError';

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        lazy: async () => ({ Component: (await import('@/pages/ComponentGallery')).ComponentGallery }),
      },
    ]
  : [];

export const appRoutes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      ...oldRoutePaths.map((path) => ({ path, element: <OldRouteRedirect /> })),
      ...devRoutes,
      { path: '*', element: <LegacyPages /> },
    ],
  },
];

export function createAppRouter(basename: string) {
  return createBrowserRouter(appRoutes, { basename });
}
