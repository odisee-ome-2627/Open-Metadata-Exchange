// routeConfig.tsx
import { Navigate, RouteObject } from 'react-router-dom';
import { NotFoundPage } from 'pages/NotFoundPage';
import { Home } from 'pages/Home';
import { Library } from 'pages/Library';
import { Explore } from 'pages/Explore';
import { SearchResources } from 'pages/SearchResources';
import { MicrositeCollections } from 'pages/MicrositeCollections';
import { SharedPreferences } from 'widgets/SharedPreferences';
import { SubscribedPreferences } from 'widgets/SubscribedPreferences';
import { SubscribedUpdates } from 'widgets/SubscribedUpdates';
import { SharedUpdates } from 'widgets/SharedUpdates';
import IMLSThemeProvider from 'shared/theme/IMLSThemeProvider';
import { Asset } from '../../../pages/Asset';
import { CollectionDetails } from '../../../pages/CollectionDetails/ui/CollectionDetails';
import { AllCollections } from '../../../pages/AllCollections';
import { SubscribedContent } from '../../../widgets/SubscribedContent';
import { SharedContent } from '../../../widgets/SharedContent';
import { LibraryContent } from '../../../widgets/LibraryContent';

export enum AppRoutes {
  HOME = 'home',
  EXPLORE = 'explore',
  LIBRARY = 'library',
  SEARCH = 'search',
  BROWSE = 'browse',
  DETAILS = 'details',
  MICROSITE = 'microsite',
  ASSET = 'asset',
  NOT_FOUND = 'not_found',
}

export const RoutePath: Record<AppRoutes, string> = {
  [AppRoutes.HOME]: '/imls',
  [AppRoutes.EXPLORE]: '/imls/explore-oer-exchange',
  [AppRoutes.LIBRARY]: '/imls/site-collections/*',
  [AppRoutes.SEARCH]: '/imls/search',
  [AppRoutes.BROWSE]: '/imls/browse',
  [AppRoutes.DETAILS]: '/imls/collection-details/:name/:id/resources',
  [AppRoutes.MICROSITE]: '/imls/microsite/:name',
  [AppRoutes.ASSET]: '/imls/asset/*',
  [AppRoutes.NOT_FOUND]: '*',
};

export const routeConfig: Record<AppRoutes, RouteObject> = {
  [AppRoutes.HOME]: {
    path: RoutePath.home,
    element: (
      <IMLSThemeProvider>
        <Home />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.EXPLORE]: {
    path: RoutePath.explore,
    element: (
      <IMLSThemeProvider>
        <Explore />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.LIBRARY]: {
    path: RoutePath.library,
    element: (
      <IMLSThemeProvider>
        <Library />
      </IMLSThemeProvider>
    ),
    children: [
      {
        index: true,
        element: (
          <Navigate
            to="/imls/site-collections/subscribed-collections"
            replace
          />
        ),
      },
      {
        path: 'main',
        element: <LibraryContent />,
      },
      {
        path: 'subscribed-collections',
        element: <SubscribedContent />,
      },
      {
        path: 'shared-collections',
        element: <SharedContent />,
      },
      {
        path: 'shared-preferences',
        element: <SharedPreferences />,
      },
      {
        path: 'subscribed-preferences',
        element: <SubscribedPreferences />,
      },
      {
        path: 'subscribed-updates',
        element: <SubscribedUpdates />,
      },
      {
        path: 'shared-updates',
        element: <SharedUpdates />,
      },
    ],
  },
  [AppRoutes.SEARCH]: {
    path: RoutePath.search,
    element: (
      <IMLSThemeProvider>
        <SearchResources />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.BROWSE]: {
    path: RoutePath.browse,
    element: (
      <IMLSThemeProvider>
        <AllCollections />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.DETAILS]: {
    path: RoutePath.details,
    element: (
      <IMLSThemeProvider>
        <CollectionDetails />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.MICROSITE]: {
    path: RoutePath.microsite,
    element: (
      <IMLSThemeProvider>
        <MicrositeCollections />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.ASSET]: {
    path: RoutePath.asset,
    element: (
      <IMLSThemeProvider>
        <Asset />
      </IMLSThemeProvider>
    ),
  },
  [AppRoutes.NOT_FOUND]: {
    path: RoutePath.not_found,
    element: <NotFoundPage />,
  },
};
